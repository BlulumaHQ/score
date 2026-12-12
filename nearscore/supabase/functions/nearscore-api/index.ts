// NearScore 網站健檢 — grading engine + report store + lead capture.
// Every score comes from a real check. Checks that need a Google API key we don't
// have yet are returned as status "pending" and excluded from the total.
import { createClient } from "npm:@supabase/supabase-js@2";
import { parseHTML } from "npm:linkedom@0.18.5";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const SITE = Deno.env.get("NEARSCORE_SITE_URL") || "https://nearscore.designpreview.dev";
const PSI_KEY = Deno.env.get("PAGESPEED_API_KEY") || "";
const PLACES_KEY = Deno.env.get("GOOGLE_PLACES_API_KEY") || "";
const UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36 NearScore/1.0";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const str = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const r1 = (n: number) => Math.round(n * 10) / 10;

type Lang = "en" | "zh";
type Item = {
  key: string; score: number; max: number; full_max: number;
  status: "pass" | "warn" | "fail" | "pending";
  title: { en: string; zh: string }; why: { en: string; zh: string };
  evidence: { en: string; zh: string }[]; fixes: { en: string; zh: string }[];
  pending_note?: { en: string; zh: string };
};
const T = (en: string, zh: string) => ({ en, zh });
const ENGINE = 3;

// ---------- safety ----------
function normalizeUrl(raw: string): URL | null {
  let s = raw.trim();
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) s = "https://" + s;
  try {
    const u = new URL(s);
    if (!["http:", "https:"].includes(u.protocol)) return null;
    if (u.port && !["80", "443"].includes(u.port)) return null;
    const h = u.hostname.toLowerCase();
    if (!h.includes(".") || h.endsWith(".local") || h.endsWith(".internal") || h === "localhost") return null;
    if (/^\d+\.\d+\.\d+\.\d+$/.test(h) || h.includes(":")) return null; // no raw IPs
    if (/(^|\.)supabase\.(co|in)$/.test(h)) return null;
    u.hash = "";
    return u;
  } catch { return null; }
}
async function timedFetch(url: string, ms: number, init: RequestInit = {}) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { ...init, signal: c.signal, headers: { "User-Agent": UA, "Accept-Language": "en,zh;q=0.8", ...(init.headers || {}) } }); }
  finally { clearTimeout(t); }
}
async function sha(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(b)).slice(0, 12).map((x) => x.toString(16).padStart(2, "0")).join("");
}

// ---------- PageSpeed Insights ----------
async function runPSI(url: string) {
  const p = new URLSearchParams({ url, strategy: "mobile" });
  ["performance", "seo", "accessibility"].forEach((c) => p.append("category", c));
  if (PSI_KEY) p.set("key", PSI_KEY);
  try {
    const r = await timedFetch("https://www.googleapis.com/pagespeedonline/v5/runPagespeed?" + p, 95000);
    if (!r.ok) return { ok: false, error: `PSI ${r.status}` } as const;
    const j = await r.json();
    const lh = j.lighthouseResult || {};
    const cat = lh.categories || {};
    const a = lh.audits || {};
    const num = (k: string) => (a[k] && typeof a[k].numericValue === "number" ? a[k].numericValue : null);
    return {
      ok: true,
      perf: cat.performance?.score ?? null,
      seo: cat.seo?.score ?? null,
      a11y: cat.accessibility?.score ?? null,
      lcp: num("largest-contentful-paint"), cls: num("cumulative-layout-shift"), tbt: num("total-blocking-time"), fcp: num("first-contentful-paint"),
      viewport: a["viewport"]?.score ?? null,
      tap: a["tap-targets"]?.score ?? null,
      font: a["font-size"]?.score ?? null,
    } as const;
  } catch (e) { return { ok: false, error: "PSI timeout" } as const; }
}

// ---------- Places (only when a key exists) ----------
// Text search is biased to the right country (regionCode + country in the query) so a city
// like "Richmond" doesn't land in Virginia. Own listing = the one whose website matches;
// if none does, fall back to a name match (the listing may link to an old site or an ordering page).
const normName = (s: string) => (s || "").toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, "");
async function runPlaces(business: string, city: string, industry: string, host: string, market: string) {
  if (!PLACES_KEY) return null;
  const region = market === "ca" ? "CA" : "US";
  const country = market === "ca" ? "Canada" : "USA";
  const search = async (q: string) => {
    const r = await timedFetch("https://places.googleapis.com/v1/places:searchText", 15000, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": PLACES_KEY, "X-Goog-FieldMask": "places.id,places.displayName,places.rating,places.userRatingCount,places.websiteUri,places.regularOpeningHours,places.photos,places.formattedAddress" },
      body: JSON.stringify({ textQuery: q, pageSize: 8, regionCode: region, languageCode: "en" }),
    });
    if (!r.ok) {
      const body = (await r.text().catch(() => "")).slice(0, 500);
      console.error(`Places searchText failed: status=${r.status} body=${body}`);
      throw new Error(`places ${r.status}: ${body}`);
    }
    return (await r.json()).places || [];
  };
  const hostBare = host.replace(/^www\./, "").toLowerCase();
  const brief = (l: any[]) => l.slice(0, 5).map((p: any) => ({ name: p.displayName?.text || "", web: p.websiteUri || "", addr: p.formattedAddress || "" }));
  try {
    const ownQ = `${business || hostBare} ${city}, ${country}`;
    const ownList = await search(ownQ);
    const byWeb = ownList.find((p: any) => (p.websiteUri || "").toLowerCase().includes(hostBare)) || null;
    const key = normName(business || hostBare.split(".")[0]);
    const byName = !byWeb && key.length >= 3 ? ownList.find((p: any) => { const n = normName(p.displayName?.text || ""); return n && (n.includes(key) || key.includes(n)); }) || null : null;
    const own = byWeb || byName;
    const compQ = `${industry} in ${city}, ${country}`;
    const compList = industry && city ? await search(compQ) : [];
    const comps = compList.filter((p: any) => !own || p.id !== own.id).slice(0, 5);
    const debug = { own_q: ownQ, own_hits: ownList.length, own_top: brief(ownList), comp_q: compQ, comp_hits: compList.length };
    return { own, ownMatch: byWeb ? "website" : byName ? "name" : null, comps, error: null as string | null, debug };
  } catch (e) {
    const msg = String((e as Error)?.message || e).slice(0, 600);
    console.error("runPlaces error:", msg);
    return { own: null, ownMatch: null, comps: [] as any[], error: msg, debug: null };
  }
}

// ---------- helpers ----------
function words(s: string) {
  return s.toLowerCase().split(/[\s,\/&|+\-]+/).map((w) => w.trim()).filter((w) => w.length >= 3 || /[一-鿿]/.test(w));
}
function hasAny(text: string, phrase: string) {
  if (!phrase) return false;
  const t = text.toLowerCase();
  if (t.includes(phrase.toLowerCase())) return true;
  return words(phrase).some((w) => t.includes(w.replace(/s$/, "")));
}
function status(score: number, max: number): Item["status"] {
  if (max === 0) return "pending";
  const p = score / max;
  return p >= 0.8 ? "pass" : p >= 0.5 ? "warn" : "fail";
}
function robotsBlocks(robots: string, bot: string) {
  // returns true if `bot` (or * when bot has no group) is disallowed from "/"
  const lines = robots.split(/\r?\n/).map((l) => l.replace(/#.*/, "").trim()).filter(Boolean);
  const groups: { agents: string[]; rules: string[] }[] = [];
  let cur: { agents: string[]; rules: string[] } | null = null;
  for (const l of lines) {
    const [k, ...rest] = l.split(":");
    const v = rest.join(":").trim();
    const key = k.trim().toLowerCase();
    if (key === "user-agent") {
      if (!cur || cur.rules.length) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(v.toLowerCase());
    } else if (cur && (key === "disallow" || key === "allow")) cur.rules.push(key + ":" + v);
  }
  const pick = groups.find((g) => g.agents.includes(bot.toLowerCase())) || groups.find((g) => g.agents.includes("*"));
  if (!pick) return false;
  const dis = pick.rules.some((r) => r === "disallow:/");
  const allowRoot = pick.rules.some((r) => r === "allow:/");
  return dis && !allowRoot;
}

// ---------- the grader ----------
async function grade(u: URL, city: string, industry: string, business: string, market: string) {
  const started = Date.now();
  const psiP = runPSI(u.toString());
  let res: Response;
  const t0 = Date.now();
  try { res = await timedFetch(u.toString(), 15000, { redirect: "follow" }); }
  catch { return { error: "fetch" }; }
  const ttfb = Date.now() - t0;
  if (!res.ok) return { error: "status", status: res.status };
  const ctype = res.headers.get("content-type") || "";
  if (!ctype.includes("html")) return { error: "not_html" };
  const html = (await res.text()).slice(0, 2_000_000);
  const finalUrl = new URL(res.url || u.toString());
  const origin = finalUrl.origin;
  const { document } = parseHTML(html);

  const [robotsTxt, sitemapOk, llmsOk] = await Promise.all([
    timedFetch(origin + "/robots.txt", 8000).then(async (r) => (r.ok && (r.headers.get("content-type") || "").includes("text") ? await r.text() : "")).catch(() => ""),
    (async () => {
      try {
        const r = await timedFetch(origin + "/sitemap.xml", 8000);
        if (r.ok && /<(urlset|sitemapindex)/i.test((await r.text()).slice(0, 5000))) return true;
      } catch { /* ignore */ }
      return false;
    })(),
    timedFetch(origin + "/llms.txt", 6000).then((r) => r.ok && (r.headers.get("content-type") || "").includes("text/plain")).catch(() => false),
  ]);
  const sitemapInRobots = /sitemap:\s*\S+/i.test(robotsTxt);

  const title = (document.querySelector("title")?.textContent || "").trim();
  const metaDesc = (document.querySelector('meta[name="description" i]')?.getAttribute("content") || "").trim();
  const h1s = Array.from(document.querySelectorAll("h1")).map((h: any) => (h.textContent || "").trim()).filter(Boolean);
  const viewport = document.querySelector('meta[name="viewport" i]')?.getAttribute("content") || "";
  const robotsMeta = (document.querySelector('meta[name="robots" i]')?.getAttribute("content") || "").toLowerCase();
  const canonical = document.querySelector('link[rel="canonical" i]')?.getAttribute("href") || "";
  const hreflangs = Array.from(document.querySelectorAll('link[rel="alternate" i][hreflang]')).map((l: any) => l.getAttribute("hreflang"));
  const imgs = Array.from(document.querySelectorAll("img"));
  const imgsAlt = imgs.filter((i: any) => (i.getAttribute("alt") || "").trim().length > 0).length;
  const iframes = Array.from(document.querySelectorAll("iframe")).map((f: any) => f.getAttribute("src") || f.getAttribute("data-src") || "");
  const links = Array.from(document.querySelectorAll("a")).map((a: any) => ({ href: (a.getAttribute("href") || "").trim(), text: (a.textContent || "").trim() }));
  const forms = document.querySelectorAll("form").length;
  const bodyText = (document.body?.textContent || "").replace(/\s+/g, " ").trim();
  // JSON-LD
  const ld: any[] = [];
  for (const s of Array.from(document.querySelectorAll('script[type="application/ld+json" i]'))) {
    try {
      const j = JSON.parse((s as any).textContent || "");
      const flat = (x: any) => { if (Array.isArray(x)) x.forEach(flat); else if (x && typeof x === "object") { ld.push(x); if (x["@graph"]) flat(x["@graph"]); } };
      flat(j);
    } catch { /* ignore broken json-ld */ }
  }
  const types = ld.flatMap((x) => (Array.isArray(x["@type"]) ? x["@type"] : [x["@type"]])).filter(Boolean).map(String);
  const LOCAL = /LocalBusiness|Restaurant|FoodEstablishment|Store|Dentist|MedicalBusiness|HomeAndConstructionBusiness|ProfessionalService|AutomotiveBusiness|HealthAndBeautyBusiness|LegalService|RealEstateAgent|Plumber|Electrician|HairSalon|BeautySalon|DaySpa|CafeOrCoffeeShop|Bakery|BarOrPub|Physician|Optician|AccountingService|LodgingBusiness|ChildCare|EntertainmentBusiness|ExerciseGym|SportsActivityLocation|Organization/;
  const hasLocalSchema = types.some((t) => LOCAL.test(t) && t !== "Organization");
  const hasOrgSchema = types.some((t) => LOCAL.test(t));
  const hasFaqSchema = types.includes("FAQPage");
  const hasFaqContent = hasFaqSchema || /\b(faq|frequently asked)\b|常見問題|常见问题/i.test(bodyText) || document.querySelectorAll("details").length >= 2;
  if (!city) {
    const loc = ld.map((x) => x.address?.addressLocality).find(Boolean);
    if (loc) city = String(loc);
  }

  // page weight of what the first screen loads (scripts, styles, first 12 images)
  const assetUrls = Array.from(new Set([
    ...Array.from(document.querySelectorAll("script[src]")).map((x: any) => x.getAttribute("src")),
    ...Array.from(document.querySelectorAll('link[rel="stylesheet" i][href]')).map((x: any) => x.getAttribute("href")),
    ...imgs.slice(0, 12).map((x: any) => x.getAttribute("src") || (x.getAttribute("srcset") || "").split(/\s/)[0]),
  ].filter(Boolean).map((h: string) => { try { return new URL(h, finalUrl).toString(); } catch { return ""; } }).filter((h) => h.startsWith("http")))).slice(0, 30);
  const sizes = await Promise.all(assetUrls.map(async (a) => {
    try {
      const r = await timedFetch(a, 6000);
      const len = Number(r.headers.get("content-length") || 0);
      if (len) { r.body?.cancel(); return len; }
      return (await r.arrayBuffer()).byteLength;
    } catch { return 0; }
  }));
  const weight = { bytes: new TextEncoder().encode(html).length + sizes.reduce((a, b) => a + b, 0), count: 1 + sizes.filter((x) => x > 0).length };

  const psi = await psiP;
  const items: Item[] = [];

  // 1 site_speed (15)
  {
    const it: Item = { key: "site_speed", score: 0, max: 0, full_max: 15, status: "pending",
      title: T("Mobile speed", "手機載入速度"),
      why: T("How long people wait on a phone before they see your site. Slow sites lose visitors before the page even appears.", "客人在手機上要等多久才看得到你的網站。太慢的話，畫面還沒出來客人就走了。"),
      evidence: [], fixes: [] };
    if (psi.ok && typeof psi.perf === "number") {
      it.max = 15; it.score = r1(psi.perf * 15);
      it.evidence.push(T(`Google PageSpeed mobile score: ${Math.round(psi.perf * 100)}/100`, `Google PageSpeed 手機分數：${Math.round(psi.perf * 100)}/100`));
      if (psi.lcp) it.evidence.push(T(`Main content appears after ${(psi.lcp / 1000).toFixed(1)} s (Google wants under 2.5 s)`, `主要畫面 ${(psi.lcp / 1000).toFixed(1)} 秒才出現（Google 建議 2.5 秒內）`));
      if (psi.cls !== null) it.evidence.push(T(`Layout shift: ${psi.cls.toFixed(2)} (under 0.1 is good)`, `畫面跳動指數：${psi.cls.toFixed(2)}（0.1 以下算好）`));
      if (psi.perf < 0.9) it.fixes.push(T("Compress and resize photos (WebP), and lazy-load images below the first screen.", "把照片壓縮並轉成 WebP，第一屏以下的圖片延後載入。"));
      if (psi.lcp && psi.lcp > 2500) it.fixes.push(T("Make the first big image or headline load first (preload it, cut heavy scripts and plugins).", "讓第一屏的大圖或標題最先載入（preload），拿掉拖慢速度的外掛和腳本。"));
      if (psi.tbt && psi.tbt > 300) it.fixes.push(T("Too much JavaScript is blocking the page. Remove unused widgets and trackers.", "太多 JavaScript 卡住畫面，拿掉用不到的小工具和追蹤碼。"));
    } else {
      // Basic speed check we can measure ourselves: server response time + page weight.
      it.max = 6;
      it.score += ttfb < 500 ? 3 : ttfb < 1000 ? 2 : ttfb < 2000 ? 1 : 0;
      const kb = Math.round(weight.bytes / 1024);
      it.score += weight.bytes < 1.5e6 ? 3 : weight.bytes < 3e6 ? 2 : weight.bytes < 5e6 ? 1 : 0;
      it.evidence.push(T(`Server answered in ${ttfb} ms (under 500 ms is good)`, `伺服器 ${ttfb} 毫秒回應（500 毫秒內算好）`));
      it.evidence.push(T(`First-screen page weight: about ${kb >= 1024 ? (kb / 1024).toFixed(1) + " MB" : kb + " KB"} across ${weight.count} files we measured (under 1.5 MB is good)`, `首頁重量：我們量到的 ${weight.count} 個檔案約 ${kb >= 1024 ? (kb / 1024).toFixed(1) + " MB" : kb + " KB"}（1.5 MB 以內算好）`));
      if (ttfb >= 1000) it.fixes.push(T("Your server is slow to answer. Move to faster hosting or turn on caching / a CDN.", "伺服器回應慢，換更快的主機或開啟快取／CDN。"));
      if (weight.bytes >= 1.5e6) it.fixes.push(T("The page is heavy. Compress photos to WebP and remove unused scripts.", "頁面太重，照片轉 WebP 壓縮，拿掉用不到的腳本。"));
      it.pending_note = T("This is our basic speed check (server time + page weight). Google's full mobile speed test (9 more points) needs a PageSpeed API key and is coming soon.", "這是基本速度檢查（伺服器回應＋頁面重量）。Google 完整手機速度測試（另外 9 分）需要 PageSpeed API key，即將接上。");
    }
    it.status = status(it.score, it.max); items.push(it);
  }

  // 2 mobile_ready (10)
  {
    const it: Item = { key: "mobile_ready", score: 0, max: 6, full_max: 10, status: "pending",
      title: T("Phone-friendly", "手機版好不好用"),
      why: T("Most people look you up on a phone. Text that is too small or buttons that are hard to tap make them leave.", "多數客人用手機找店。字太小、按鈕很難按，客人就會離開。"),
      evidence: [], fixes: [] };
    const okVp = /width\s*=\s*device-width/i.test(viewport);
    const blocksZoom = /user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/i.test(viewport);
    if (okVp) { it.score += 4; it.evidence.push(T("Has a mobile viewport tag", "有手機版 viewport 設定")); }
    else { it.evidence.push(T("No mobile viewport tag: phones show a shrunken desktop page", "沒有手機版 viewport 設定，手機看到的是縮小的電腦版")); it.fixes.push(T("Add <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"> and a responsive layout.", "加上 viewport 設定，版面改成響應式。")); }
    if (okVp && !blocksZoom) { it.score += 2; } else if (blocksZoom) { it.evidence.push(T("Pinch-to-zoom is turned off", "網站關掉了雙指放大")); it.fixes.push(T("Allow pinch-to-zoom (remove user-scalable=no / maximum-scale=1).", "開放雙指放大（拿掉 user-scalable=no 或 maximum-scale=1）。")); }
    if (psi.ok && typeof psi.a11y === "number") {
      it.max = 10; it.score += r1(psi.a11y * 4);
      it.evidence.push(T(`Google tap-and-read check (accessibility): ${Math.round(psi.a11y * 100)}/100`, `Google 易讀易按檢查（無障礙）：${Math.round(psi.a11y * 100)}/100`));
      if (psi.a11y < 0.9) it.fixes.push(T("Increase text contrast, label buttons and form fields, and keep tap targets at least 48 px.", "加強文字對比、按鈕和表單加上標籤、可點的地方至少 48px。"));
    } else it.pending_note = PSI_KEY
      ? T("Part of this check uses Google's test, which didn't answer this time.", "這項有一部分要用 Google 的測試，這次沒有回應。")
      : T("Part of this check (Google's mobile-friendliness test, 4 more points) needs a PageSpeed API key and is coming soon.", "這項有一部分（Google 易讀易按檢查，另外 4 分）需要 PageSpeed API key，即將推出。");
    it.status = status(it.score, it.max); items.push(it);
  }

  // 3 gbp_profile (15) — needs Places
  const places = await runPlaces(business, city, industry, finalUrl.hostname, market);
  {
    const it: Item = { key: "gbp_profile", score: 0, max: 0, full_max: 15, status: "pending",
      title: T("Google Business Profile", "Google 商家檔案"),
      why: T("When people search \"near me\", your Google listing shows before your website. Reviews, photos and hours need to be complete.", "客人搜「附近」時，先看到的是你的 Google 商家檔案。評論、照片、營業時間都要齊全。"),
      evidence: [], fixes: [] };
    const mapLinks = links.filter((l) => /g\.page|maps\.app\.goo\.gl|google\.[a-z.]+\/maps|goo\.gl\/maps|g\.co\/kgs/i.test(l.href));
    if (places && places.error) {
      it.pending_note = T("We can't reach Google's business data right now. Not counted in your score.", "暫時查不到 Google 資料，這項目前不計分。");
      it.evidence.push(mapLinks.length ? T("Your site links to a Google Maps / Business listing", "網站上有連到 Google 地圖／商家檔案") : T("No link to your Google listing found on the page", "網頁上沒有連到 Google 商家檔案的連結"));
    } else if (places && places.own) {
      const p = places.own; it.max = 15; it.score = 4;
      if ((p.rating || 0) >= 4.3) it.score += 3;
      it.score += Math.min(3, ((p.userRatingCount || 0) / 30) * 3);
      if (p.regularOpeningHours) it.score += 2;
      if ((p.photos || []).length >= 5) it.score += 2;
      if (places.ownMatch === "website") it.score += 1; it.score = r1(it.score);
      it.evidence.push(T(`Found: ${p.displayName?.text || ""} · ${p.rating ?? "-"}★ · ${p.userRatingCount ?? 0} reviews`, `找到：${p.displayName?.text || ""} · ${p.rating ?? "-"} 星 · ${p.userRatingCount ?? 0} 則評論`));
      if (places.ownMatch === "name") {
        it.evidence.push(T(`Your Google listing links to ${p.websiteUri ? p.websiteUri.replace(/^https?:\/\//, "").slice(0, 60) : "no website"}, not this site`, `你的 Google 商家檔案連到的是 ${p.websiteUri ? p.websiteUri.replace(/^https?:\/\//, "").slice(0, 60) : "（沒有填網站）"}，不是這個網站`));
        it.fixes.push(T("Update the website field on your Google Business Profile to this site.", "把 Google 商家檔案上的網站改成這個網址。"));
      }
      if ((p.rating || 0) < 4.3) it.fixes.push(T("Ask happy customers for Google reviews (a QR code at the counter works well).", "請滿意的客人留 Google 評論（櫃台放 QR code 很有效）。"));
      if (!p.regularOpeningHours) it.fixes.push(T("Add your opening hours to Google.", "在 Google 上填好營業時間。"));
      if ((p.photos || []).length < 5) it.fixes.push(T("Add at least 5 real photos to your Google listing.", "Google 商家檔案至少放 5 張真實照片。"));
    } else if (places && !places.own) {
      it.max = 15; it.score = 0;
      it.evidence.push(T("We could not find a Google Business Profile that links to this website", "找不到連到這個網站的 Google 商家檔案"));
      it.fixes.push(T("Claim or create your Google Business Profile and add this website to it.", "認領或建立 Google 商家檔案，並填上這個網站。"));
    } else {
      it.pending_note = T("Needs the Google Business (Places) API, coming soon. Not counted in your score.", "需要 Google 商家 API（即將接上），這項目前不計分。");
      it.evidence.push(mapLinks.length ? T("Your site links to a Google Maps / Business listing", "網站上有連到 Google 地圖／商家檔案") : T("No link to your Google listing found on the page", "網頁上沒有連到 Google 商家檔案的連結"));
    }
    it.status = status(it.score, it.max); items.push(it);
  }

  // 4 map_embed (5)
  {
    const it: Item = { key: "map_embed", score: 0, max: 3, full_max: 5, status: "pending",
      title: T("Map on your site", "網站上的地圖"),
      why: T("Lets customers see where you are and get directions without leaving your site.", "讓客人不用離開網站就看得到你在哪、怎麼走。"),
      evidence: [], fixes: [] };
    const embed = iframes.find((s) => /google\.[a-z.]+\/maps|maps\.google\./i.test(s));
    const mapLink = links.some((l) => /g\.page|maps\.app\.goo\.gl|google\.[a-z.]+\/maps|goo\.gl\/maps/i.test(l.href));
    if (embed) { it.score = 3; it.evidence.push(T("Google Map is embedded on the homepage", "首頁有嵌入 Google 地圖")); }
    else {
      it.evidence.push(mapLink ? T("Only a link to Google Maps, no map shown on the page", "只有 Google 地圖連結，網頁上沒有地圖") : T("No Google Map on the homepage", "首頁沒有 Google 地圖"));
      it.fixes.push(T("Embed your Google Map (from your Business Profile) near your address and hours.", "在地址和營業時間旁邊嵌入你的 Google 地圖。"));
    }
    if (places?.own) { it.max = 5; it.score += embed ? 2 : 0; }
    else it.pending_note = T("Checking that the map points to your exact listing needs the Google Business API (2 points, not counted yet).", "確認地圖指向正確商家要用 Google 商家 API（2 分，先不計）。");
    it.status = status(it.score, it.max); items.push(it);
  }

  // 5 local_keywords (15)
  {
    const it: Item = { key: "local_keywords", score: 0, max: 13, full_max: 15, status: "pending",
      title: T("City + service words", "地區和行業關鍵字"),
      why: T(`People search "${industry || "your service"} in ${city || "your city"}". If those words aren't on your site, Google doesn't know to show you.`, `客人會搜「${city || "城市"} ${industry || "你的行業"}」。網站上沒寫這些字，Google 就不知道要推薦你。`),
      evidence: [], fixes: [] };
    const tCity = hasAny(title, city), tInd = hasAny(title, industry);
    const h1All = h1s.join(" ");
    const hHit = hasAny(h1All, city) || hasAny(h1All, industry);
    const mHit = hasAny(metaDesc, city) || hasAny(metaDesc, industry);
    if (tCity) it.score += 2.5; if (tInd) it.score += 2.5;
    if (hHit) it.score += 3; if (mHit) it.score += 2; if (hasLocalSchema) it.score += 3;
    it.evidence.push(T(`Page title: "${title.slice(0, 90) || "(missing)"}"`, `網頁標題：「${title.slice(0, 90) || "（沒有）"}」`));
    it.evidence.push(T(`Title mentions city: ${tCity ? "yes" : "no"} · service: ${tInd ? "yes" : "no"}`, `標題有城市：${tCity ? "有" : "沒有"}・有行業：${tInd ? "有" : "沒有"}`));
    it.evidence.push(T(`Main heading (H1) mentions city or service: ${hHit ? "yes" : "no"}`, `主標題（H1）有城市或行業：${hHit ? "有" : "沒有"}`));
    it.evidence.push(T(`Local business data for Google (schema): ${hasLocalSchema ? "yes" : "no"}`, `給 Google 看的商家資料（schema）：${hasLocalSchema ? "有" : "沒有"}`));
    if (!tCity || !tInd) it.fixes.push(T(`Rewrite the page title like "${industry || "Service"} in ${city || "City"} | ${business || "Business name"}".`, `標題改成「${city || "城市"}${industry || "行業"}｜${business || "店名"}」這種寫法。`));
    if (!hHit) it.fixes.push(T("Put your service and city in the main headline on the first screen.", "第一屏主標題寫出行業和城市。"));
    if (!mHit) it.fixes.push(T("Write a meta description that names your service, your city and why people choose you.", "寫一段 meta description，講清楚行業、城市和客人選你的理由。"));
    if (!hasLocalSchema) it.fixes.push(T("Add LocalBusiness schema with your name, address, phone and hours.", "加上 LocalBusiness schema（店名、地址、電話、營業時間）。"));
    it.pending_note = T("Name/address/phone matching against your Google listing needs the Google Business API (2 points, not counted yet).", "店名、地址、電話是否和 Google 商家一致，要用 Google 商家 API 才能比對（2 分，先不計）。");
    it.score = r1(it.score); it.status = status(it.score, it.max); items.push(it);
  }

  // 6 ai_search_visibility (10)
  {
    const it: Item = { key: "ai_search_visibility", score: 0, max: 10, full_max: 10, status: "pending",
      title: T("Visible to AI search", "AI 搜尋看得到你嗎"),
      why: T("More people now ask ChatGPT, Gemini or Perplexity where to go. AI can only recommend you if it can read and understand your site.", "現在很多人直接問 ChatGPT、Gemini 找店。AI 要讀得到、看得懂你的網站，才會推薦你。"),
      evidence: [], fixes: [] };
    const bots = ["GPTBot", "OAI-SearchBot", "PerplexityBot", "ClaudeBot", "Google-Extended"];
    const blocked = robotsTxt ? bots.filter((b) => robotsBlocks(robotsTxt, b)) : [];
    if (!blocked.length) { it.score += 3; it.evidence.push(T("AI crawlers are allowed in robots.txt", "robots.txt 沒有擋 AI 爬蟲")); }
    else { it.evidence.push(T(`robots.txt blocks: ${blocked.join(", ")}`, `robots.txt 擋掉了：${blocked.join("、")}`)); it.fixes.push(T("Allow AI search crawlers (GPTBot, OAI-SearchBot, PerplexityBot) in robots.txt.", "在 robots.txt 開放 AI 搜尋爬蟲（GPTBot、OAI-SearchBot、PerplexityBot）。")); }
    if (hasOrgSchema) { it.score += 3; it.evidence.push(T(`Structured data found: ${Array.from(new Set(types)).slice(0, 4).join(", ")}`, `有結構化資料：${Array.from(new Set(types)).slice(0, 4).join("、")}`)); }
    else { it.evidence.push(T("No structured business data (schema) for AI to read", "沒有讓 AI 讀的結構化商家資料（schema）")); it.fixes.push(T("Add Organization / LocalBusiness schema so AI can read who you are, where, and when you're open.", "加上 Organization／LocalBusiness schema，讓 AI 讀得懂你是誰、在哪、幾點開。")); }
    if (hasFaqContent) { it.score += 2; it.evidence.push(T(hasFaqSchema ? "FAQ with FAQ schema" : "Has FAQ / Q&A content", hasFaqSchema ? "有 FAQ 和 FAQ schema" : "有常見問題內容")); }
    else { it.evidence.push(T("No FAQ / Q&A content", "沒有常見問題內容")); it.fixes.push(T("Add a short FAQ answering what customers ask most (prices, parking, booking).", "加一段常見問題，回答客人最常問的（價格、停車、怎麼預約）。")); }
    const readable = bodyText.length >= 600;
    if (readable) { it.score += 2; it.evidence.push(T("Main text is readable without running JavaScript", "不用跑 JavaScript 就讀得到主要文字")); }
    else { it.evidence.push(T(`Only ${bodyText.length} characters of text before JavaScript runs: many AI crawlers see an almost empty page`, `不跑 JavaScript 只讀得到 ${bodyText.length} 個字，很多 AI 爬蟲看到的是幾乎空白的頁面`)); it.fixes.push(T("Serve real text in the HTML (server-side rendering or pre-rendering).", "讓 HTML 直接帶出文字內容（伺服器端渲染或預先渲染）。")); }
    it.evidence.push(T(`llms.txt: ${llmsOk ? "yes" : "no"} (optional extra)`, `llms.txt：${llmsOk ? "有" : "沒有"}（加分選項）`));
    it.status = status(it.score, it.max); items.push(it);
  }

  // 7 seo_basics (10)
  {
    const it: Item = { key: "seo_basics", score: 0, max: 10, full_max: 10, status: "pending",
      title: T("SEO basics", "SEO 基本功"),
      why: T("The basics Google needs to find, trust and list your pages, and to avoid the 'Not secure' warning.", "Google 要找得到、信得過、收得進你的網頁，也不會跳出「不安全」警告。"),
      evidence: [], fixes: [] };
    const https = finalUrl.protocol === "https:";
    const titleOk = title.length >= 10 && title.length <= 65;
    const metaOk = metaDesc.length >= 50 && metaDesc.length <= 170;
    const h1Ok = h1s.length === 1;
    const indexable = !/noindex/.test(robotsMeta) && !/noindex/i.test(res.headers.get("x-robots-tag") || "");
    const altRatio = imgs.length ? imgsAlt / imgs.length : 1;
    const sm = sitemapOk || sitemapInRobots;
    if (https) it.score += 2; else it.fixes.push(T("Turn on HTTPS so browsers stop showing 'Not secure'.", "開啟 HTTPS，瀏覽器就不會顯示「不安全」。"));
    if (sm) it.score += 2; else it.fixes.push(T("Publish a sitemap.xml and submit it in Google Search Console.", "建立 sitemap.xml 並提交到 Google Search Console。"));
    if (titleOk) it.score += 1.5; else it.fixes.push(T(`Page title is ${title.length} characters; aim for 30–60.`, `網頁標題 ${title.length} 個字元，建議 30–60。`));
    if (metaOk) it.score += 1.5; else it.fixes.push(T(metaDesc ? `Meta description is ${metaDesc.length} characters; aim for 120–160.` : "Add a meta description (120–160 characters).", metaDesc ? `meta description ${metaDesc.length} 個字元，建議 120–160。` : "加上 meta description（120–160 個字元）。"));
    if (h1Ok) it.score += 1; else it.fixes.push(T(`Use exactly one H1 on the page (found ${h1s.length}).`, `一頁只放一個 H1（現在有 ${h1s.length} 個）。`));
    if (indexable) it.score += 1; else it.fixes.push(T("The page is set to noindex, so Google will not list it.", "這頁被設成 noindex，Google 不會收錄。"));
    if (altRatio >= 0.8) it.score += 1; else it.fixes.push(T(`Only ${imgsAlt} of ${imgs.length} images have alt text.`, `${imgs.length} 張圖只有 ${imgsAlt} 張有 alt 文字。`));
    it.evidence.push(T(`HTTPS: ${https ? "yes" : "no"} · sitemap: ${sm ? "yes" : "no"} · H1 count: ${h1s.length} · images with alt: ${imgsAlt}/${imgs.length}`, `HTTPS：${https ? "有" : "沒有"}・sitemap：${sm ? "有" : "沒有"}・H1 數量：${h1s.length}・圖片 alt：${imgsAlt}/${imgs.length}`));
    it.evidence.push(T(`Canonical: ${canonical ? "yes" : "no"} · language versions (hreflang): ${hreflangs.length ? hreflangs.join(", ") : "none"}`, `Canonical：${canonical ? "有" : "沒有"}・語言版本（hreflang）：${hreflangs.length ? hreflangs.join("、") : "沒有"}`));
    if (psi.ok && typeof psi.seo === "number") it.evidence.push(T(`Google Lighthouse SEO: ${Math.round(psi.seo * 100)}/100`, `Google Lighthouse SEO：${Math.round(psi.seo * 100)}/100`));
    it.score = r1(it.score); it.status = status(it.score, it.max); items.push(it);
  }

  // 8 contact_cta (10)
  {
    const it: Item = { key: "contact_cta", score: 0, max: 10, full_max: 10, status: "pending",
      title: T("Easy to contact or book", "好不好聯絡、預約"),
      why: T("When a customer is ready, one tap should call you, book, or order. Every extra step loses people.", "客人想找你的那一刻，一按就能打電話、預約或點餐。多一步就少一個客人。"),
      evidence: [], fixes: [] };
    const tel = links.find((l) => /^tel:/i.test(l.href));
    const BOOK = /calendly|opentable|resy|booking|book|reserve|reservation|appointment|square\.site|squareup|fresha|janeapp|vagaro|mindbody|toasttab|ubereats|doordash|skipthedishes|fantuan|order|quote|預約|訂位|點餐|報價/i;
    const bookLink = links.find((l) => BOOK.test(l.href) || BOOK.test(l.text));
    const CTA = /call|book|reserve|order|contact|get a quote|free quote|schedule|appointment|visit us|directions|預約|訂位|點餐|聯絡|致電|來電|報價/i;
    const firstLinks = links.slice(0, Math.max(12, Math.ceil(links.length * 0.3)));
    const aboveFold = firstLinks.some((l) => CTA.test(l.text)) || Array.from(document.querySelectorAll("button")).slice(0, 6).some((b: any) => CTA.test(b.textContent || ""));
    if (tel) { it.score += 4; it.evidence.push(T(`Tap-to-call link: ${tel.href.replace(/^tel:/i, "")}`, `一按撥號：${tel.href.replace(/^tel:/i, "")}`)); }
    else { it.evidence.push(T("No tap-to-call phone link", "沒有一按撥號的電話連結")); it.fixes.push(T("Make your phone number a tap-to-call link (tel:) in the header.", "把電話做成一按撥號（tel:），放在頁首。")); }
    if (forms || bookLink) { it.score += 3; it.evidence.push(T(forms ? "Has a contact / booking form" : `Booking / ordering link: "${(bookLink!.text || bookLink!.href).slice(0, 40)}"`, forms ? "有聯絡或預約表單" : `有預約／點餐連結：「${(bookLink!.text || bookLink!.href).slice(0, 40)}」`)); }
    else { it.evidence.push(T("No form or booking link", "沒有表單或預約連結")); it.fixes.push(T("Add a short contact form or an online booking / ordering button.", "加一個簡短的聯絡表單，或線上預約／點餐按鈕。")); }
    if (aboveFold) { it.score += 3; it.evidence.push(T("A clear action button near the top of the page", "頁面上方有明顯的行動按鈕")); }
    else { it.fixes.push(T("Put one clear button (Call / Book / Order) on the first screen.", "第一屏放一個明顯的按鈕（致電／預約／點餐）。")); }
    it.status = status(it.score, it.max); items.push(it);
  }

  // 9 competitor_compare (10)
  const competitors: any[] = [];
  {
    const it: Item = { key: "competitor_compare", score: 0, max: 0, full_max: 10, status: "pending",
      title: T("Vs. nearby competitors", "和附近同行比"),
      why: T("Shows whether the businesses around you are ahead of you or behind you on Google.", "讓你看到附近同行在 Google 上是走在你前面，還是後面。"),
      evidence: [], fixes: [] };
    if (places && places.error) {
      it.pending_note = T("We can't reach Google's business data right now, so nearby competitors can't be compared. Not counted in your score.", "暫時查不到 Google 資料，無法和附近同行比較，這項先不計分。");
    } else if (places && places.comps.length) {
      for (const c of places.comps) competitors.push({ name: c.displayName?.text, rating: c.rating ?? null, reviews: c.userRatingCount ?? 0, website: c.websiteUri || null });
      const own = places.own;
      const better = competitors.filter((c) => (c.reviews || 0) > (own?.userRatingCount || 0)).length;
      it.max = 10; it.score = better <= 2 ? 10 : better <= 4 ? 6 : 3;
      it.evidence.push(T(`${better} of ${competitors.length} nearby ${industry} businesses have more Google reviews than you`, `附近 ${competitors.length} 家${industry}裡，有 ${better} 家的 Google 評論比你多`));
    } else {
      it.pending_note = T("Needs the Google Business (Places) API to find real nearby competitors. Coming soon; not counted in your score.", "要用 Google 商家 API 才能找出附近真正的同行，即將接上，這項先不計分。");
    }
    it.status = status(it.score, it.max); items.push(it);
  }

  const measuredMax = items.reduce((s, i) => s + i.max, 0);
  const earned = items.reduce((s, i) => s + i.score, 0);
  const total = measuredMax ? Math.round((earned / measuredMax) * 100) : 0;
  const worst = items.filter((i) => i.max > 0).sort((a, b) => a.score / a.max - b.score / b.max)[0];
  return {
    ok: true,
    total, earned: r1(earned), measured_max: measuredMax,
    final_url: finalUrl.toString(), host: finalUrl.hostname, city, industry, business,
    worst: worst?.key || null,
    items, competitors,
    meta: { engine: ENGINE, psi: psi.ok, places: !!places && !places.error, places_error: places?.error || null, places_debug: places?.debug || null, own_match: places?.ownMatch || null, ms: Date.now() - started, checked_at: new Date().toISOString() },
  };
}

// ---------- public shapes ----------
function summaryOf(row: any) {
  const r = row.result || {};
  return {
    id: row.id, url: row.final_url || row.url, host: row.host, business: row.business, city: row.city, industry: row.industry,
    market: row.market, total: row.total, measured_max: row.measured_max, created_at: row.created_at, is_sample: row.is_sample,
    worst: r.worst,
    items: (r.items || []).map((i: any) => ({ key: i.key, title: i.title, status: i.status, max: i.max, full_max: i.full_max, score: i.score, why: i.why, pending_note: i.pending_note, top_fix: i.key === r.worst ? i.fixes?.[0] : undefined })),
    meta: r.meta, unlocked: !!row.unlocked_at || row.is_sample,
  };
}
function fullOf(row: any) {
  const s = summaryOf(row);
  return { ...s, items: (row.result?.items || []), competitors: row.result?.competitors || [] };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let b: any;
  try { b = await req.json(); } catch { return json({ error: "bad_json" }, 400); }

  if (b.action === "grade") {
    const u = normalizeUrl(str(b.url, 300));
    if (!u) return json({ error: "url" }, 400);
    const city = str(b.city, 80), industry = str(b.industry, 80), business = str(b.business, 120);
    if (!city || !industry) return json({ error: "fields" }, 400);
    const lang: Lang = b.lang === "zh" ? "zh" : "en";
    const market = b.market === "ca" || /\.ca$/i.test(u.hostname) ? "ca" : "us";
    const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0] || "0";
    const ipHash = await sha(ip + "nearscore");
    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await db.from("nearscore_reports").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", since);
    if ((count || 0) >= 15) return json({ error: "rate" }, 429);

    // reuse a fresh result for the same site/city/industry (saves Google quota)
    const fresh = new Date(Date.now() - 15 * 60_000).toISOString();
    const { data: prev } = await db.from("nearscore_reports").select("result,total,measured_max,final_url,host").eq("host", u.hostname.replace(/^www\./, "")).eq("city", city).eq("industry", industry).gte("created_at", fresh).order("created_at", { ascending: false }).limit(1);
    let result: any = prev?.[0]?.result?.meta?.engine === ENGINE ? prev[0].result : null;
    if (!result) {
      result = await grade(u, city, industry, business, market);
      if (!result.ok) return json({ error: result.error || "grade", status: result.status }, 422);
    }
    const row = {
      url: u.toString(), final_url: result.final_url, host: String(result.host).replace(/^www\./, ""), business, city: result.city || city, industry,
      market, lang, total: result.total, measured_max: result.measured_max, result, ip_hash: ipHash,
    };
    const { data, error } = await db.from("nearscore_reports").insert(row).select("*").single();
    if (error) return json({ error: "db" }, 500);
    return json({ token: data.token, report: summaryOf(data) });
  }

  if (b.action === "get") {
    const id = str(b.id, 60);
    if (!/^[0-9a-f-]{36}$/.test(id)) return json({ error: "id" }, 400);
    const { data } = await db.from("nearscore_reports").select("*").eq("id", id).maybeSingle();
    if (!data) return json({ error: "not_found" }, 404);
    const own = str(b.token, 80) === data.token;
    if (data.is_sample || (own && data.unlocked_at)) return json({ report: fullOf(data) });
    return json({ report: summaryOf(data), can_unlock: own });
  }

  if (b.action === "unlock") {
    const id = str(b.id, 60), token = str(b.token, 80);
    const email = str(b.email, 120).toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) return json({ error: "email" }, 400);
    if (str(b.website_hp, 50)) return json({ error: "spam" }, 400); // honeypot
    const { data: row } = await db.from("nearscore_reports").select("*").eq("id", id).eq("token", token).maybeSingle();
    if (!row) return json({ error: "auth" }, 401);
    const name = str(b.name, 80), phone = str(b.phone, 40);
    if (!row.unlocked_at) {
      const brand = row.market === "ca" ? "SwiftSite" : "SwiftLift";
      const items = row.result?.items || [];
      const weak = items.filter((i: any) => i.max > 0 && i.status !== "pass").map((i: any) => `${i.title.zh} ${i.score}/${i.max}`).join("、");
      const link = `${SITE}/report/?id=${row.id}`;
      const { data: lead } = await db.from("pcc_leads").insert({
        brand, name: name || row.business || row.host, email, phone: phone || null,
        source: "nearscore",
        subject: `NearScore 網站健檢：${row.host} ${row.total}/100`,
        ask: `用 NearScore 健檢了 ${row.final_url || row.url}（${row.city || "城市未填"}・${row.industry || "行業未填"}），總分 ${row.total}/100。`,
        status: "new",
        notes: `報告：${link}\n語言：${row.lang}｜市場：${row.market}\n要加強：${weak || "無"}\n建議跟進：寄 ${brand} 免費改版預覽，針對最弱的一項開頭。不要自動寄信，由業務部起草、Sony 寄。`,
        next_followup_at: new Date(Date.now() + 24 * 3600_000).toISOString(),
      }).select("id").single();
      await db.from("nearscore_reports").update({ email, name: name || null, phone: phone || null, unlocked_at: new Date().toISOString(), lead_id: lead?.id || null }).eq("id", row.id);
      row.unlocked_at = new Date().toISOString();
    }
    return json({ report: fullOf(row) });
  }

  if (b.action === "ping") return json({ ok: true, psi_key: !!PSI_KEY, places_key: !!PLACES_KEY });
  return json({ error: "action" }, 400);
});
