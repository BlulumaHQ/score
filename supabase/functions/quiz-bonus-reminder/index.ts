// quiz-bonus-reminder: daily "credit expires in 2 days" email for AI Readiness Score leads.
// NOT DEPLOYED. Deploy with verify_jwt=false (auth is the x-reminder-key header). See ACTIVATION.md.
// Call: POST /functions/v1/quiz-bonus-reminder   header x-reminder-key: <QUIZ_REMINDER_KEY>
//   default = dry run (nothing sent, nothing marked). Live send needs body {"dry_run":false} AND env QUIZ_REMINDER_LIVE=1.
import { createClient } from "npm:@supabase/supabase-js@2";
import { run, type Lead } from "./core.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const db = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const COLS = "id,token,email,name,lang,bonus_category,bonus_amount,bonus_expires_at,marketing_consent,unsubscribed,reminder_sent_at";
const FROM = Deno.env.get("QUIZ_REMINDER_FROM") ?? "Bluluma Design <hello@send.bluluma.com>";
const REPLY_TO = Deno.env.get("QUIZ_REMINDER_REPLY_TO") ?? "sony@bluluma.com";

const j = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });

function sameKey(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

Deno.serve(async (req) => {
  const secret = Deno.env.get("QUIZ_REMINDER_KEY");
  if (!secret || secret.length < 20) return j({ error: "not configured" }, 503);
  const given = req.headers.get("x-reminder-key") ?? "";
  if (!sameKey(given, secret)) return j({ error: "unauthorized" }, 401);
  if (req.method !== "POST") return j({ error: "method" }, 405);

  let body: { dry_run?: unknown; limit?: unknown } = {};
  try { body = await req.json(); } catch { /* empty body = defaults */ }
  const dryRun = body.dry_run !== false; // only an explicit false turns it off
  const limit = Math.max(1, Math.min(50, Number(body.limit) || 50));
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const liveEnabled = Deno.env.get("QUIZ_REMINDER_LIVE") === "1" && !!resendKey;

  try {
    const result = await run({
      now: () => Date.now(),
      apiBase: `${URL_}/functions/v1/quiz-api`,
      dryRun,
      liveEnabled,
      limit,
      delayMs: 600,
      async listCandidates(nowIso, untilIso, n) {
        const { data, error } = await db.from("quiz_leads").select(COLS)
          .eq("marketing_consent", true).eq("unsubscribed", false).is("reminder_sent_at", null)
          .gt("bonus_expires_at", nowIso).lte("bonus_expires_at", untilIso)
          .order("bonus_expires_at", { ascending: true }).limit(n);
        if (error) throw new Error("db list");
        return (data ?? []) as Lead[];
      },
      async claim(id, ts) {
        const { data, error } = await db.from("quiz_leads").update({ reminder_sent_at: ts })
          .eq("id", id).is("reminder_sent_at", null).eq("marketing_consent", true).eq("unsubscribed", false).select("id");
        if (error) throw new Error("db claim");
        return (data ?? []).length === 1;
      },
      async release(id, ts) {
        await db.from("quiz_leads").update({ reminder_sent_at: null }).eq("id", id).eq("reminder_sent_at", ts);
      },
      async send(m) {
        const r = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json", "Idempotency-Key": `quiz-bonus-reminder-${m.id}` },
          body: JSON.stringify({
            from: FROM, to: [m.to], reply_to: REPLY_TO, subject: m.subject, text: m.text, html: m.html,
            headers: { "List-Unsubscribe": `<${m.unsub}>` },
          }),
        });
        if (!r.ok) throw new Error(`resend ${r.status}`);
      },
    });
    return j(result);
  } catch (e) {
    return j({ error: String((e as Error).message) }, 500);
  }
});
