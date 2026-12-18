// quiz-bonus-reminder core: pure logic + run() with injected dependencies (so it can be tested offline).
// Sends the "your $300 credit expires in 2 days" email (task note 2026-12-18, Sony approved 11/23 + 12/7).

export const WINDOW_MS = 48 * 3600 * 1000;
export const ADDRESS = "Unit 103, 8828 Heather Street, Vancouver BC";
export const SENDER = "Bluluma Design";

export interface Lead {
  id: string;
  token: string;
  email: string;
  name: string | null;
  lang: string | null;
  bonus_category: string | null;
  bonus_amount?: number | null;
  bonus_expires_at: string;
  marketing_consent: boolean;
  unsubscribed: boolean;
  reminder_sent_at: string | null;
}

// Same labels as BONUS in src/v3.html. "found" (AI Foundations) has no BONUS entry there: label is a guess, to confirm.
const CAT: Record<string, [string, string]> = {
  web: ["Website project", "網站項目"],
  lead: ["Lead Response System", "客戶自動回覆系統"],
  ops: ["AI Automation project", "AI 自動化項目"],
  mkt: ["SEO & AI Search package", "SEO 與 AI 搜尋方案"],
  data: ["Business Dashboard", "業務 Dashboard"],
  found: ["AI Foundations", "AI 基礎"],
};

export const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export const langOf = (l: Lead): "en" | "zh" => (l.lang === "zh" ? "zh" : "en");

export function isEligible(l: Lead, now: number): boolean {
  if (l.marketing_consent !== true) return false;
  if (l.unsubscribed === true) return false;
  if (l.reminder_sent_at) return false;
  if (!l.email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(l.email)) return false;
  const exp = Date.parse(l.bonus_expires_at);
  if (!Number.isFinite(exp)) return false;
  return exp > now && exp <= now + WINDOW_MS; // strictly future, at most 48h away
}

// Date shown in Vancouver time (the business is in BC), never UTC.
export function fmtDate(iso: string, lang: "en" | "zh"): string {
  const d = new Date(iso);
  if (lang === "zh") {
    const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Vancouver", month: "numeric", day: "numeric" }).formatToParts(d);
    const g = (t: string) => p.find((x) => x.type === t)!.value;
    return `${g("month")} 月 ${g("day")} 日`;
  }
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Vancouver", month: "long", day: "numeric" }).format(d);
}

export function buildEmail(l: Lead, apiBase: string) {
  const lang = langOf(l);
  const i = lang === "zh" ? 1 : 0;
  const date = fmtDate(l.bonus_expires_at, lang);
  const cat = (CAT[l.bonus_category ?? ""] ?? CAT.found)[i];
  const name = (l.name ?? "").trim();
  const unsub = `${apiBase}?action=unsubscribe&id=${encodeURIComponent(l.id)}&token=${encodeURIComponent(l.token)}`;
  const amount = 300; // fixed by the offer copy ($300), not read from data

  let subject: string, text: string, html: string;
  if (lang === "zh") {
    subject = `你的 $${amount} 折抵 ${date} 到期`;
    const greet = name ? `${name} 你好，` : "你好，";
    const body = `你做完 AI 準備度測驗後拿到的 $${amount} 折抵，${date} 就到期了。它可以用在你分數最低的那一項：${cat}。想用的話，直接回這封信，告訴我們你最想先解決哪件事，我們會先寫一份提案給你看，不用打電話。不需要也沒關係，報告會一直留著給你看。`;
    const foot = `${SENDER}\n${ADDRESS}\n你收到這封信，是因為你做測驗時勾選了接收獎勵到期提醒。不想再收到：`;
    text = `${greet}${body}\n\n${SENDER}\n\n--\n${foot} ${unsub}\n`;
    html = wrap(`<p>${esc(greet)}${esc(body)}</p><p>${SENDER}</p>`, `${SENDER}<br>${ADDRESS}<br>你收到這封信，是因為你做測驗時勾選了接收獎勵到期提醒。<a href="${esc(unsub)}">取消訂閱</a>`, "zh-Hant");
  } else {
    subject = `Your $${amount} credit expires ${date}`;
    const greet = name ? `Hi ${name}, ` : "Hi, ";
    const body = `the $${amount} credit from your AI Readiness Score expires on ${date}. You can use it on your lowest-scoring area: ${cat}. To use it, reply with the one thing you'd most like to fix and we'll send you a written proposal. No call needed. If now isn't the time, that's fine. Your report is still yours.`;
    const foot = `${SENDER}\n${ADDRESS}\nYou're getting this because you agreed to reward-expiry reminders when you took the quiz. Unsubscribe:`;
    text = `${greet}${body}\n\n${SENDER}\n\n--\n${foot} ${unsub}\n`;
    html = wrap(`<p>${esc(greet)}${esc(body)}</p><p>${SENDER}</p>`, `${SENDER}<br>${ADDRESS}<br>You're getting this because you agreed to reward-expiry reminders when you took the quiz. <a href="${esc(unsub)}">Unsubscribe</a>`, "en");
  }
  return { to: l.email, subject, text, html, unsub, lang, date, category: cat };
}

function wrap(main: string, foot: string, lang: string) {
  return `<!doctype html><html lang="${lang}"><body style="margin:0;padding:24px;background:#ffffff;color:#16171a;font:16px/1.6 -apple-system,Segoe UI,Helvetica,Arial,'Noto Sans TC',sans-serif"><div style="max-width:560px">${main}<hr style="border:0;border-top:1px solid #e3e5e8;margin:28px 0 12px"><p style="font-size:12px;color:#5b5f66;line-height:1.5">${foot}</p></div></body></html>`;
}

export interface Deps {
  now: () => number;
  apiBase: string;
  dryRun: boolean;
  liveEnabled: boolean; // env gate: live sending also needs QUIZ_REMINDER_LIVE=1
  limit: number;
  delayMs: number;
  listCandidates(nowIso: string, untilIso: string, limit: number): Promise<Lead[]>;
  claim(id: string, ts: string): Promise<boolean>; // atomic: set reminder_sent_at only if still null + still consenting
  release(id: string, ts: string): Promise<void>; // undo claim after a failed send
  send(m: { to: string; subject: string; text: string; html: string; unsub: string; id: string }): Promise<void>;
  sleep?: (ms: number) => Promise<void>;
}

export async function run(d: Deps) {
  const now = d.now();
  const dry = d.dryRun || !d.liveEnabled;
  const raw = await d.listCandidates(new Date(now).toISOString(), new Date(now + WINDOW_MS).toISOString(), d.limit);
  const eligible = raw.filter((l) => isEligible(l, now)).slice(0, d.limit);
  const out = { dry_run: dry, live_gate_open: d.liveEnabled, candidates: raw.length, eligible: eligible.length, sent: 0, skipped_claimed: 0, failed: 0, items: [] as unknown[] };
  for (const l of eligible) {
    const m = buildEmail(l, d.apiBase);
    if (dry) { out.items.push({ id: l.id, lang: m.lang, date: m.date, category: m.category, action: "would_send" }); continue; }
    const ts = new Date(d.now()).toISOString();
    if (!(await d.claim(l.id, ts))) { out.skipped_claimed++; continue; }
    try {
      await d.send({ to: m.to, subject: m.subject, text: m.text, html: m.html, unsub: m.unsub, id: l.id });
      out.sent++; out.items.push({ id: l.id, action: "sent" });
    } catch (e) {
      out.failed++; out.items.push({ id: l.id, action: "failed_released", error: String((e as Error).message).slice(0, 120) });
      try { await d.release(l.id, ts); } catch { out.items.push({ id: l.id, action: "release_failed_stays_marked" }); }
    }
    if (d.delayMs > 0) await (d.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms))))(d.delayMs);
  }
  return out;
}
