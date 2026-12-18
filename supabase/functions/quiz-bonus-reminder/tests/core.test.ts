// Offline tests, fake data only. Run: node --experimental-strip-types --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { run, isEligible, buildEmail, fmtDate, esc, type Lead, type Deps } from "../core.ts";

const NOW = Date.parse("2026-12-20T18:00:00Z");
const H = 3600 * 1000;
const base = (o: Partial<Lead> = {}): Lead => ({
  id: "id-1", token: "tok-1", email: "test1@example.invalid", name: "Alex", lang: "en", bonus_category: "lead",
  bonus_expires_at: new Date(NOW + 30 * H).toISOString(), marketing_consent: true, unsubscribed: false, reminder_sent_at: null, ...o,
});

function harness(rows: Lead[], over: Partial<Deps> = {}) {
  const store = new Map(rows.map((r) => [r.id, { ...r }]));
  const sent: any[] = [];
  const deps: Deps = {
    now: () => NOW, apiBase: "https://x.supabase.co/functions/v1/quiz-api", dryRun: false, liveEnabled: true, limit: 50, delayMs: 0,
    // fake DB returns EVERYTHING so core's own filter is what gets tested
    listCandidates: async () => [...store.values()].map((r) => ({ ...r })),
    claim: async (id, ts) => { const r = store.get(id)!; if (r.reminder_sent_at || !r.marketing_consent || r.unsubscribed) return false; r.reminder_sent_at = ts; return true; },
    release: async (id, ts) => { const r = store.get(id)!; if (r.reminder_sent_at === ts) r.reminder_sent_at = null; },
    send: async (m) => { sent.push(m); },
    ...over,
  };
  return { store, sent, deps };
}

test("picks: consent + not unsubscribed + within 48h + not sent", () => {
  assert.equal(isEligible(base(), NOW), true);
  assert.equal(isEligible(base({ marketing_consent: false }), NOW), false);
  assert.equal(isEligible(base({ unsubscribed: true }), NOW), false);
  assert.equal(isEligible(base({ reminder_sent_at: new Date(NOW - H).toISOString() }), NOW), false);
  assert.equal(isEligible(base({ email: "not-an-email" }), NOW), false);
  assert.equal(isEligible(base({ bonus_expires_at: "garbage" }), NOW), false);
});

test("window boundaries: (now, now+48h]", () => {
  const at = (ms: number) => base({ bonus_expires_at: new Date(NOW + ms).toISOString() });
  assert.equal(isEligible(at(0), NOW), false, "expires exactly now = already expired");
  assert.equal(isEligible(at(1), NOW), true);
  assert.equal(isEligible(at(48 * H), NOW), true, "exactly 48h included");
  assert.equal(isEligible(at(48 * H + 1), NOW), false, "48h + 1ms excluded");
  assert.equal(isEligible(at(-H), NOW), false, "past");
  assert.equal(isEligible(at(10 * 24 * H), NOW), false, "far future");
});

test("timezone: date shown in Vancouver time, not UTC", () => {
  // 2026-12-26 03:00Z = Dec 25 19:00 PST
  assert.equal(fmtDate("2026-12-26T03:00:00Z", "en"), "December 25");
  assert.equal(fmtDate("2026-12-26T03:00:00Z", "zh"), "12 月 25 日");
  // Local midnight is 07:00Z (UTC-7, what this runtime's tz data gives for BC in Dec 2026) or 08:00Z (UTC-8):
  // 06:59:59Z is Dec 25 under both, 08:00Z is Dec 26 under both. Offset comes from Intl, never hardcoded.
  assert.equal(fmtDate("2026-12-26T06:59:59Z", "en"), "December 25");
  assert.equal(fmtDate("2026-12-26T08:00:00Z", "en"), "December 26");
  // DST (PDT, UTC-7): 2026-07-01 06:59Z is still Jun 30
  assert.equal(fmtDate("2026-07-01T06:59:00Z", "en"), "June 30");
});

test("language: zh and en copy, unknown/null lang falls back to en", () => {
  const zh = buildEmail(base({ lang: "zh", name: "小明", bonus_expires_at: "2026-12-26T03:00:00Z", bonus_category: "web" }), "https://x/q");
  assert.equal(zh.subject, "你的 $300 折抵 12 月 25 日 到期");
  assert.match(zh.text, /^小明 你好，你做完 AI 準備度測驗後拿到的 \$300 折抵，12 月 25 日 就到期了。它可以用在你分數最低的那一項：網站項目。/);
  assert.match(zh.text, /Bluluma Design/);
  const en = buildEmail(base({ bonus_expires_at: "2026-12-26T03:00:00Z" }), "https://x/q");
  assert.equal(en.subject, "Your $300 credit expires December 25");
  assert.match(en.text, /^Hi Alex, the \$300 credit from your AI Readiness Score expires on December 25\. You can use it on your lowest-scoring area: Lead Response System\./);
  assert.equal(buildEmail(base({ lang: null }), "https://x/q").lang, "en");
  assert.equal(buildEmail(base({ lang: "fr" }), "https://x/q").lang, "en");
  assert.match(buildEmail(base({ name: null }), "u").text, /^Hi, the/);
  assert.match(buildEmail(base({ lang: "zh", name: null }), "u").text, /^你好，你做完/);
  assert.match(buildEmail(base({ bonus_category: "found" }), "u").text, /AI Foundations/);
  assert.match(buildEmail(base({ bonus_category: "zzz" }), "u").text, /AI Foundations/, "unknown category falls back, no 'undefined'");
});

test("footer: sender, mailing address, unsubscribe link in text + html; HTML escapes name", () => {
  const m = buildEmail(base({ id: "a b", token: "t&k", name: `<script>alert(1)</script> & "Q"` }), "https://x.supabase.co/functions/v1/quiz-api");
  for (const part of [m.text, m.html]) {
    assert.match(part, /Bluluma Design/);
    assert.match(part, /Unit 103, 8828 Heather Street, Vancouver BC/);
  }
  assert.equal(m.unsub, "https://x.supabase.co/functions/v1/quiz-api?action=unsubscribe&id=a%20b&token=t%26k");
  assert.ok(m.html.includes(`href="https://x.supabase.co/functions/v1/quiz-api?action=unsubscribe&amp;id=a%20b&amp;token=t%26k"`));
  assert.ok(!m.html.includes("<script>"));
  assert.ok(m.html.includes("&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;Q&quot;"));
  assert.equal(esc(`<>&"'`), "&lt;&gt;&amp;&quot;&#39;");
});

test("run: sends only eligible leads, marks them, skips the rest", async () => {
  const rows = [
    base({ id: "ok-en" }), base({ id: "ok-zh", lang: "zh", email: "t2@example.invalid" }),
    base({ id: "no-consent", marketing_consent: false }), base({ id: "unsub", unsubscribed: true }),
    base({ id: "late", bonus_expires_at: new Date(NOW + 72 * H).toISOString() }),
    base({ id: "expired", bonus_expires_at: new Date(NOW - H).toISOString() }),
    base({ id: "already", reminder_sent_at: new Date(NOW - 5 * H).toISOString() }),
  ];
  const h = harness(rows);
  const r = await run(h.deps);
  assert.equal(r.eligible, 2); assert.equal(r.sent, 2);
  assert.deepEqual(h.sent.map((m) => m.id).sort(), ["ok-en", "ok-zh"]);
  assert.ok(h.store.get("ok-en")!.reminder_sent_at);
  assert.equal(h.store.get("no-consent")!.reminder_sent_at, null);
});

test("unsubscribe between list and send: claim refuses, nothing sent", async () => {
  const h = harness([base({ id: "u1" })]);
  const listed = h.deps.listCandidates;
  h.deps.listCandidates = async (...a) => { const x = await listed(...a); h.store.get("u1")!.unsubscribed = true; return x; };
  const r = await run(h.deps);
  assert.equal(r.sent, 0); assert.equal(r.skipped_claimed, 1); assert.equal(h.sent.length, 0);
});

test("repeat call: second run sends nothing (no duplicates)", async () => {
  const h = harness([base({ id: "r1" }), base({ id: "r2", email: "t3@example.invalid" })]);
  assert.equal((await run(h.deps)).sent, 2);
  const again = await run(h.deps);
  assert.equal(again.sent, 0); assert.equal(h.sent.length, 2);
});

test("concurrent calls: atomic claim lets only one send per lead", async () => {
  const h = harness([base({ id: "c1" })]);
  const [a, b] = await Promise.all([run(h.deps), run(h.deps)]);
  assert.equal(a.sent + b.sent, 1); assert.equal(h.sent.length, 1);
});

test("send failure: claim is released so tomorrow's run can retry; others still go", async () => {
  const h = harness([base({ id: "f1" }), base({ id: "f2", email: "t4@example.invalid" })]);
  h.deps.send = async (m) => { if (m.id === "f1") throw new Error("resend 500"); h.sent.push(m); };
  const r = await run(h.deps);
  assert.equal(r.failed, 1); assert.equal(r.sent, 1);
  assert.equal(h.store.get("f1")!.reminder_sent_at, null, "restored");
  assert.ok(h.store.get("f2")!.reminder_sent_at);
  h.deps.send = async (m) => { h.sent.push(m); };
  assert.equal((await run(h.deps)).sent, 1, "retry sends f1 only");
});

test("release failure: lead stays marked (never double-sends)", async () => {
  const h = harness([base({ id: "x1" })]);
  h.deps.send = async () => { throw new Error("boom"); };
  h.deps.release = async () => { throw new Error("db down"); };
  const r = await run(h.deps);
  assert.equal(r.failed, 1);
  assert.ok(h.store.get("x1")!.reminder_sent_at);
});

test("dry run (default) and closed live gate: nothing sent, nothing marked", async () => {
  for (const o of [{ dryRun: true }, { liveEnabled: false }]) {
    const h = harness([base({ id: "d1" })], o);
    const r = await run(h.deps);
    assert.equal(r.dry_run, true); assert.equal(r.eligible, 1); assert.equal(r.sent, 0);
    assert.equal(h.sent.length, 0); assert.equal(h.store.get("d1")!.reminder_sent_at, null);
    assert.ok(!JSON.stringify(r).includes("example.invalid"), "response carries no email");
  }
});

test("limit caps a batch", async () => {
  const rows = Array.from({ length: 5 }, (_, i) => base({ id: `l${i}`, email: `t${i}@example.invalid` }));
  const h = harness(rows, { limit: 3 });
  assert.equal((await run(h.deps)).sent, 3);
});
