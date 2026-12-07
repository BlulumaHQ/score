/* NearScore front-end: grader form, report page, feedback form. No framework. */
(() => {
  const API = "https://uzdjwpkgldzhnoxjeyrw.supabase.co/functions/v1/nearscore-api";
  const SBU = "https://uzdjwpkgldzhnoxjeyrw.supabase.co/rest/v1/product_feedback";
  const SBK = "sb_publishable_ifsg2zxajGqu19GsJ2X4RQ_KHBHGIvi";
  const ZH = (document.documentElement.lang || "").startsWith("zh");
  const L = ZH ? "zh" : "en";
  const CTA = {
    us: { brand: "SwiftLift", url: "https://swiftlift.app/start?utm_source=nearscore&utm_medium=report" },
    ca: { brand: "SwiftSite", url: "https://swiftsite.ca/?utm_source=nearscore&utm_medium=report#preview" },
  };
  const t = (en, zh) => (ZH ? zh : en);
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const post = async (body) => {
    const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || "error"), { code: j.error, status: r.status });
    return j;
  };
  const reportPath = ZH ? "/zh/report/" : "/report/";

  /* ---------- reveal on scroll ---------- */
  const io = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" }) : null;
  document.querySelectorAll(".rv").forEach((el) => (io ? io.observe(el) : el.classList.add("in")));

  /* ---------- hero slider ---------- */
  const slides = [...document.querySelectorAll(".slide")];
  const dots = [...document.querySelectorAll(".dots button")];
  if (slides.length > 1) {
    let i = 0, timer;
    const go = (n) => {
      i = (n + slides.length) % slides.length;
      slides.forEach((s, k) => s.classList.toggle("on", k === i));
      dots.forEach((d, k) => d.setAttribute("aria-current", k === i ? "true" : "false"));
      const cap = $(".slide-cap"); if (cap) cap.textContent = slides[i].dataset.cap || "";
    };
    const auto = () => { clearInterval(timer); if (!matchMedia("(prefers-reduced-motion: reduce)").matches) timer = setInterval(() => go(i + 1), 6500); };
    dots.forEach((d, k) => d.addEventListener("click", () => { go(k); auto(); }));
    go(0); auto();
  }

  /* ---------- grader form ---------- */
  const gf = document.getElementById("grade-form");
  if (gf) {
    const urlIn = gf.querySelector("[name=url]"), mk = gf.querySelector("[name=market]");
    urlIn.addEventListener("change", () => { if (/\.ca(\/|$)/i.test(urlIn.value.trim()) && mk) mk.value = "ca"; });
    gf.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(gf), err = gf.querySelector(".err");
      err.textContent = "";
      const body = { action: "grade", url: String(fd.get("url") || "").trim(), city: String(fd.get("city") || "").trim(), industry: String(fd.get("industry") || "").trim(), business: String(fd.get("business") || "").trim(), market: fd.get("market"), lang: L };
      if (!body.url || !body.city || !body.industry) { err.textContent = t("Please fill in your website, city and type of business.", "請填寫網址、城市和行業。"); return; }
      const ov = document.getElementById("progress");
      const steps = [...ov.querySelectorAll("li")];
      ov.classList.add("on");
      let k = 0;
      const tick = () => { steps.forEach((s, n) => { s.className = n < k ? "done" : n === k ? "now" : ""; }); };
      tick();
      const iv = setInterval(() => { if (k < steps.length - 1) { k++; tick(); } }, 1400);
      try {
        const j = await post(body);
        try { localStorage.setItem("ns_t_" + j.report.id, j.token); } catch {}
        k = steps.length; tick();
        setTimeout(() => (location.href = reportPath + "?id=" + j.report.id + "#t=" + j.token), 350);
      } catch (x) {
        clearInterval(iv); ov.classList.remove("on");
        err.textContent = ({
          url: t("That web address doesn't look right. Try something like yourbusiness.com", "網址看起來不對，請輸入像 yourbusiness.com 這樣的網址。"),
          fields: t("Please fill in your city and type of business.", "請填寫城市和行業。"),
          rate: t("Too many checks from this connection. Please try again in an hour.", "這個網路檢查太多次了，請一小時後再試。"),
          fetch: t("We couldn't reach that website. Check the address and try again.", "連不到這個網站，請確認網址再試一次。"),
          status: t("That website returned an error page. Check the address and try again.", "這個網站回傳錯誤頁面，請確認網址。"),
          not_html: t("That address isn't a web page.", "這個網址不是網頁。"),
        })[x.code] || t("Something went wrong. Please try again.", "出了點問題，請再試一次。");
      }
    });
  }

  /* ---------- report page ---------- */
  const rp = document.getElementById("report");
  if (rp) renderReport(rp);

  async function renderReport(root) {
    const id = new URLSearchParams(location.search).get("id");
    let token = (location.hash.match(/t=([a-f0-9]+)/) || [])[1] || "";
    if (token) { try { localStorage.setItem("ns_t_" + id, token); } catch {} history.replaceState(null, "", location.pathname + location.search); }
    if (!token) { try { token = localStorage.getItem("ns_t_" + id) || ""; } catch {} }
    if (!id) { root.innerHTML = `<p class="wrap">${t("No report selected.", "沒有指定報告。")}</p>`; return; }
    let j;
    try { j = await post({ action: "get", id, token }); }
    catch { root.innerHTML = `<div class="wrap rp-empty"><h1>${t("Report not found", "找不到這份報告")}</h1><p><a class="btn btn-primary" href="${ZH ? "/zh/" : "/"}#check">${t("Check a website", "檢查網站")}</a></p></div>`; return; }
    draw(root, j.report, token, j.can_unlock);
  }

  function ring(score) {
    const r = 70, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, score)) / 100;
    const col = score >= 80 ? "var(--pass)" : score >= 50 ? "var(--warn)" : "var(--fail)";
    return `<svg viewBox="0 0 180 180" class="ring" role="img" aria-label="${score}/100"><circle cx="90" cy="90" r="${r}" fill="none" stroke="#e9e7e1" stroke-width="16"/><circle class="arc" cx="90" cy="90" r="${r}" fill="none" stroke="${col}" stroke-width="16" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" transform="rotate(-90 90 90)" style="--c:${c}"/></svg>`;
  }
  const label = (s) => ({ pass: t("Good", "良好"), warn: t("Needs work", "要加強"), fail: t("Fix first", "優先修正"), pending: t("Coming soon", "即將推出") }[s]);
  const verdict = (n) => n >= 80 ? t("Strong. A few tweaks away from great.", "很不錯，再調整幾處就更好。") : n >= 60 ? t("Okay, but customers are slipping through.", "還可以，但有客人在流失。") : t("Your site is costing you customers.", "你的網站正在讓你流失客人。");

  function draw(root, r, token, canUnlock) {
    const cta = CTA[r.market] || CTA.us;
    const worst = r.items.find((i) => i.key === r.worst);
    const pend = r.items.filter((i) => i.status === "pending").length;
    const measuredItems = r.items.filter((i) => i.max > 0).length;
    const date = new Date(r.created_at).toLocaleDateString(ZH ? "zh-TW" : "en-CA", { year: "numeric", month: "short", day: "numeric" });
    document.title = `${r.host} · ${r.total}/100 · NearScore`;
    const itemsHtml = r.items.map((i) => {
      const full = r.unlocked && i.evidence;
      const pts = i.max > 0 ? `<span class="pts num">${i.score}/${i.max}</span>` : `<span class="pts num muted">— /${i.full_max}</span>`;
      return `<article class="it st-${i.status}">
        <header><i class="dot" aria-hidden="true"></i><h3>${esc(i.title[L])}</h3><span class="badge">${label(i.status)}</span>${pts}</header>
        <p class="why">${esc(i.why[L])}</p>
        ${i.pending_note ? `<p class="pn">${esc(i.pending_note[L])}</p>` : ""}
        ${full && i.evidence.length ? `<div class="ev"><b>${t("What we found", "我們查到")}</b><ul>${i.evidence.map((e) => `<li>${esc(e[L])}</li>`).join("")}</ul></div>` : ""}
        ${full && i.fixes.length ? `<div class="fx"><b>${t("How to fix it", "怎麼修")}</b><ol>${i.fixes.map((e) => `<li>${esc(e[L])}</li>`).join("")}</ol></div>` : ""}
      </article>`;
    }).join("");
    const gate = r.unlocked ? "" : `
      <section class="gate" id="unlock">
        <div class="gate-in">
          <div><span class="eyebrow">${t("Full report", "完整報告")}</span>
          <h2>${t("See what we found and exactly how to fix each item", "看完整檢查結果，和每一項怎麼修")}</h2>
          <p>${t("Free. We'll keep a copy for you. No spam, no automatic emails.", "免費。我們會幫你保存這份報告，不會亂寄信。")}</p></div>
          ${canUnlock ? `<form id="unlock-form" novalidate>
            <label class="field"><span>${t("Email", "Email")} *</span><input name="email" type="email" autocomplete="email" required></label>
            <div class="row2"><label class="field"><span>${t("Name (optional)", "名字（選填）")}</span><input name="name" autocomplete="name"></label>
            <label class="field"><span>${t("Phone (optional)", "電話（選填）")}</span><input name="phone" type="tel" autocomplete="tel"></label></div>
            <div class="hp" aria-hidden="true"><input name="website_hp" tabindex="-1" autocomplete="off"></div>
            <button class="btn btn-primary" type="submit">${t("Show my full report", "看完整報告")}</button>
            <p class="err" role="alert"></p>
            <p class="fine">${t(`By continuing you agree that ${cta.brand} may contact you once about this report.`, `送出即表示同意 ${cta.brand} 就這份報告聯絡你一次。`)}</p>
          </form>` : `<p><a class="btn btn-primary" href="${ZH ? "/zh/" : "/"}#check">${t("Check your own website", "檢查你自己的網站")}</a></p>`}
        </div>
      </section>`;
    root.innerHTML = `
      <section class="rp-head"><div class="wrap rp-grid">
        <div class="score">${ring(r.total)}<div class="score-n"><b class="num" data-n="${r.total}">${r.total}</b><span>/100</span></div></div>
        <div>
          ${r.is_sample ? `<span class="sample">${t("Sample report · real data", "樣本報告・真實資料")}</span>` : ""}
          <p class="eyebrow">${t("NearScore website check", "NearScore 網站健檢")}</p>
          <h1>${esc(r.business || r.host)}</h1>
          <p class="host"><a href="${esc(r.url)}" rel="nofollow noopener" target="_blank">${esc(r.host)}</a> · ${esc(r.city || "")} · ${esc(r.industry || "")} · ${date}</p>
          <p class="verdict">${verdict(r.total)}</p>
          <p class="basis">${t(`Score based on ${measuredItems} of 9 checks (${r.measured_max} of 100 points measured). ${pend} checks need Google's business data and are coming soon.`, `分數依 9 項中的 ${measuredItems} 項計算（已量測 ${r.measured_max} / 100 分），另外 ${pend} 項要用 Google 商家資料，即將推出。`)}</p>
        </div>
      </div></section>
      ${worst ? `<section class="wrap worst"><span class="eyebrow">${t("Fix this first", "最該先修")}</span><h2>${esc(worst.title[L])}: <span class="num">${worst.score}/${worst.max}</span></h2><p>${esc(worst.why[L])}</p>${(worst.top_fix || (worst.fixes && worst.fixes[0])) ? `<p class="tf">${esc((worst.top_fix || worst.fixes[0])[L])}</p>` : ""}</section>` : ""}
      <section class="wrap lights"><span class="eyebrow">${t("All 9 checks", "全部 9 項")}</span><div class="items">${itemsHtml}</div></section>
      ${gate}
      <section class="wrap cmpbox"><span class="eyebrow">${t("Vs. nearby competitors", "和附近同行比")}</span>
        ${r.competitors && r.competitors.length ? `<table class="cmp"><thead><tr><th>${t("Business", "商家")}</th><th>${t("Rating", "評分")}</th><th>${t("Reviews", "評論數")}</th></tr></thead><tbody>${r.competitors.map((c) => `<tr><td>${esc(c.name)}</td><td class="num">${c.rating ?? "–"}</td><td class="num">${c.reviews}</td></tr>`).join("")}</tbody></table>`
          : `<p class="pn">${t("Needs the Google Business API. Once connected, you'll see the top nearby businesses in your category side by side with you: rating, reviews and site score.", "需要 Google 商家 API。接上之後，這裡會並排顯示附近同行的評分、評論數和網站分數。")}</p>`}
      </section>
      <section class="rp-cta"><div class="wrap">
        <div><span class="eyebrow">${t("Free redesign preview", "免費改版預覽")}</span>
        <h2>${t("Want to see your site with these fixed?", "想看看這些問題修好之後的樣子？")}</h2>
        <p>${t(`${cta.brand} builds a live preview of your new homepage using your own content. You only pay if you like it.`, `${cta.brand} 用你現有的內容做一個新首頁的即時預覽，喜歡才付費。`)}</p></div>
        <a class="btn btn-white" href="${cta.url}&utm_campaign=${encodeURIComponent(r.host)}" target="_blank" rel="noopener">${t("Get my free preview", "拿免費預覽")}</a>
      </div></section>`;
    if (!r.unlocked && canUnlock) {
      const f = document.getElementById("unlock-form");
      f.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(f), err = f.querySelector(".err");
        err.textContent = "";
        const email = String(fd.get("email") || "").trim();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) { err.textContent = t("Please enter a valid email.", "請輸入正確的 Email。"); return; }
        const b = f.querySelector("button"); b.disabled = true;
        try {
          const j = await post({ action: "unlock", id: r.id, token, email, name: fd.get("name"), phone: fd.get("phone"), website_hp: fd.get("website_hp") });
          draw(root, j.report, token, false);
          document.querySelector(".lights").scrollIntoView({ behavior: "smooth" });
        } catch { b.disabled = false; err.textContent = t("Something went wrong. Please try again.", "出了點問題，請再試一次。"); }
      });
    }
  }

  /* ---------- feedback form (beta) ---------- */
  document.querySelectorAll("form.feedback").forEach((f) => {
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(f), out = f.querySelector(".err"), ok = f.querySelector(".ok");
      out.textContent = ""; ok.textContent = "";
      if (fd.get("company")) return;
      const m = String(fd.get("message") || "").trim();
      if (m.length < 2) { out.textContent = t("Please write a message.", "請寫下內容。"); return; }
      const b = f.querySelector("button"); b.disabled = true;
      try {
        const r = await fetch(SBU, { method: "POST", headers: { apikey: SBK, Authorization: "Bearer " + SBK, "Content-Type": "application/json", Prefer: "return=minimal" },
          body: JSON.stringify({ product: "nearscore", source: f.dataset.source || "landing", kind: fd.get("kind") || "feedback", name: String(fd.get("name") || "").trim().slice(0, 80) || null, email: String(fd.get("email") || "").trim().slice(0, 120) || null, message: m.slice(0, 4000), lang: L, page: location.href.slice(0, 300), user_agent: navigator.userAgent.slice(0, 300) }) });
        if (!r.ok) throw new Error();
        f.reset(); ok.textContent = t("Thank you! We read every message.", "謝謝！每一則我們都會看。");
      } catch { out.textContent = t("Couldn't send. Please try again.", "送不出去，請再試一次。"); }
      b.disabled = false;
    });
  });
})();
