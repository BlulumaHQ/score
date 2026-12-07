#!/usr/bin/env python3
"""Builds the NearScore landing pages (EN + 中文) and report pages into public/.
Edit strings here, then run: python3 build.py"""
import json, os, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
PUB = os.path.join(ROOT, "public")
BASE = os.environ.get("NS_BASE", "https://nearscore.designpreview.dev")
SAMPLE_ID = os.environ.get("NS_SAMPLE", "SAMPLE")
V = "8"  # asset version

ICON = {
 "check": '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5l3 3 7-7"/></svg>',
}

S = {
"en": dict(
  lang="en", path="/", other="/zh/", title="NearScore: Free Website Grader for Local Businesses",
  desc="Free website check for local businesses. See your score in under a minute: speed, mobile, local Google keywords, AI search visibility and what to fix first.",
  beta='Beta: NearScore is completely free while we test it. Found a bug or have an idea? <a href="#feedback">Tell us</a>.',
  nav=[("#how","How it works"),("#checks","What we check"),(f"/report/?id={SAMPLE_ID}","Sample report"),("#faq","FAQ")],
  navcta="Check my site",
  h1='Is your website losing customers to the shop <em>down the street?</em>',
  lead="Enter your website. In under a minute NearScore checks speed, mobile, local Google signals and AI search, then tells you in plain English what to fix first.",
  chips=["Free","No account needed","English & 中文"],
  caps=["A real NearScore report","Restaurant owner, Vancouver","Plumbing & heating, Surrey"],
  alts=["NearScore website report showing a score out of 100 with green, yellow and red checks","Restaurant owner leaning on her counter reading her website score on a phone before opening","Plumbing company owner in his work van checking his website report on his phone"],
  form_h="Check your website", form_p="Free. Results in about a minute.",
  f_url="Your website", f_url_ph="yourbusiness.com", f_city="City", f_city_ph="Vancouver", f_ind="Type of business", f_ind_ph="Plumber, dentist, café…",
  f_biz="Business name (optional)", f_mk="Country", mk=[("us","United States"),("ca","Canada")], f_btn="Get my score",
  f_fine="We only read your public homepage. Nothing is installed on your site.",
  prog_h="Checking your website…", prog=["Opening your homepage","Measuring speed and page weight","Reading titles, headings and schema","Checking AI search access","Scoring 9 checks"],
  pains_eb="Why it matters", pains_h="Most local websites quietly lose customers", pains_p="Not because the business is bad. Because the website is slow, vague, or invisible to the places people now search.",
  pains=[("53%","Leave a slow mobile page","More than half of mobile visits are abandoned when a page takes over 3 seconds to load.","Source: Google / SOASTA"),
         ("76%","Visit within a day","Of people who search on their phone for something nearby, 76% visit a business within a day. Are they finding you or your competitor?","Source: Google"),
         ("AI","Ask ChatGPT first","More customers now ask ChatGPT, Gemini or Perplexity who to call. If AI can't read your site, it can't recommend you.","")],
  show_tag="Real report, real data", show_h="Your score, what's wrong, and what to fix first",
  show_p="This is the actual report NearScore made for TTOP Chicken in Richmond, BC. Every number comes from a live check of their homepage.",
  callouts=[("A score out of 100, explained","Green, yellow and red lights for each check, with one sentence on why it matters to your customers."),
            ("The first thing to fix","We put your weakest area at the top, with the exact fix, so you know where to start."),
            ("Checks AI search too","We check whether ChatGPT, Perplexity and Google's AI can read your site, which most graders skip.")],
  show_btn="Open the sample report",
  checks_eb="What we check", checks_h="9 checks, 100 points, all from your live site",
  checks_p="Every point comes from a real test of your homepage. Two checks need Google's business data; until that's connected, they're marked and left out of your score instead of guessed.",
  checks=[("Mobile speed",15,"Server response time and page weight now; Google's full mobile speed test coming soon."),
          ("Phone-friendly",10,"Mobile layout, zoom and how easy it is to read and tap."),
          ("Google Business Profile",15,"Reviews, photos and hours on your Google listing.","soon"),
          ("Map on your site",5,"A Google Map so customers see where you are."),
          ("City + service words",15,"Your city and service in the title, headline, description and schema."),
          ("Visible to AI search",10,"AI crawlers allowed, structured data, FAQ, readable text."),
          ("SEO basics",10,"HTTPS, sitemap, title, description, one H1, image alt text."),
          ("Easy to contact or book",10,"Tap-to-call, a form or booking link, a clear button up top."),
          ("Vs. nearby competitors",10,"How the top businesses near you compare.","soon")],
  soon="Coming soon · not counted yet",
  cmp_eb="How we're different", cmp_h="Other graders were built for marketers. NearScore is built for the owner.",
  cmp_cols=["","NearScore","HubSpot Website Grader","Owner.com Grader","Semrush SEO Checker"],
  cmp_rows=[("Made for","Local service businesses and restaurants","Any website","Restaurants","SEO professionals"),
            ("Your city and business type in the check","Yes","No","Yes","No"),
            ("Checks if AI search can read your site","Yes","Not in published checks","Not in published checks","Not in published checks"),
            ("See your score before giving an email","Yes, summary is instant","No, email first","Website only","Not published"),
            ("Report in Chinese (繁體中文)","Yes","No","No","No"),
            ("Next step after the report","A free live redesign preview","Share the report","Book a sales call","Paid plans")],
  cmp_note="Based on each tool's public pages, checked December 2026.",
  story_eb="Who it's for", story_h="For owners who are too busy to learn SEO",
  story_p="Plumbers, cafés, clinics, salons, contractors. If customers find you on Google or Maps, NearScore shows you, in plain words, what's helping and what's hurting.",
  story_li=["No jargon. Every item says why it matters to your customers.","No sales call needed. Read it on your phone.","Bilingual: switch to 中文 any time."],
  story_btn="Check my website",
  how_eb="How it works", how_h="One minute, three steps",
  steps=[("Step 1","Enter your site","Your website, your city and what you do. That's it."),
         ("Step 2","Get your score","We test your live homepage and score 9 checks out of 100."),
         ("Step 3","Fix or get help","Unlock the full fix list with your email, or get a free redesign preview.")],
  faq_eb="Questions", faq_h="FAQ",
  faq=[("Is NearScore really free?","Yes. The score, the 9 checks and the full fix list are free. You don't need an account or a credit card."),
       ("What exactly do you check?","Your public homepage: speed and page weight, mobile setup, Google Maps embed, whether your city and service appear in your title, headline and description, structured data, AI crawler access in robots.txt, SEO basics like HTTPS and sitemap, and how easy it is to call or book."),
       ("Why are two checks 'coming soon'?","Google Business Profile and nearby competitor checks need Google's business data. Rather than guess, we leave them out of your score until that's connected. Your score is based only on what we actually measured."),
       ("Will you email me or call me?","Nothing is sent automatically. If you unlock the full report, SwiftLift or SwiftSite may contact you once about it. That's all."),
       ("What do you do with my website and email?","We store the report so you can come back to it, and your email so we can follow up once. We never sell it. Ask us to delete it any time through the feedback form."),
       ("My score is low. Does that mean my site is bad?","Not always. Many good-looking sites miss basics that customers and Google need, like a tap-to-call button or your city in the page title. Most fixes are small.")],
  fb_eb="Beta feedback", fb_h="Help us make it better", fb_p="Something broken, confusing, or missing? We read every message.",
  fb_kind="Type", kinds=[("feedback","Feedback"),("bug","Report a problem"),("idea","Feature idea"),("other","Other")],
  fb_msg="Message", fb_name="Name (optional)", fb_email="Email (optional)", fb_btn="Send",
  ft_h="Find out where you stand. It takes a minute.", ft_btn="Check my website",
  ft_cols=[("Product",[("#how","How it works"),("#checks","What we check"),(f"/report/?id={SAMPLE_ID}","Sample report")]),
           ("Free previews",[("https://swiftlift.app/?utm_source=nearscore","SwiftLift (US)"),("https://swiftsite.ca/?utm_source=nearscore","SwiftSite (Canada)")]),
           ("Help",[("#faq","FAQ"),("#feedback","Send feedback"),("/zh/","中文版")])],
  ft_copy="© 2026 NearScore · A free tool from SwiftLift & SwiftSite",
  rp_title="Your NearScore website report",
),
"zh": dict(
  lang="zh-Hant", path="/zh/", other="/", title="NearScore 網站健檢：免費幫在地商家的網站打分數",
  desc="免費網站健檢，一分鐘看分數：速度、手機版、在地 Google 關鍵字、AI 搜尋看不看得到你，以及最該先修哪裡。",
  beta='測試版：NearScore 現在完全免費。發現問題或有想法？<a href="#feedback">告訴我們</a>。',
  nav=[("#how","怎麼用"),("#checks","檢查什麼"),(f"/zh/report/?id={SAMPLE_ID}","樣本報告"),("#faq","常見問題")],
  navcta="檢查我的網站",
  h1='你的網站，是不是把客人<em>送給隔壁同行？</em>',
  lead="輸入網址，一分鐘內幫你檢查速度、手機版、在地 Google 訊號和 AI 搜尋，用白話告訴你先修哪裡。",
  chips=["免費","不用註冊","中文和英文"],
  caps=["真實的 NearScore 報告","溫哥華餐廳老闆","素里水電公司"],
  alts=["NearScore 網站報告，顯示百分制分數和紅黃綠燈號","餐廳老闆開店前靠在櫃台用手機看網站分數","水電公司老闆在工作車上用手機看網站報告"],
  form_h="檢查你的網站", form_p="免費，大約一分鐘出結果。",
  f_url="你的網址", f_url_ph="yourbusiness.com", f_city="城市", f_city_ph="Vancouver", f_ind="行業", f_ind_ph="水電、牙醫、咖啡店…",
  f_biz="店名（選填）", f_mk="國家", mk=[("ca","加拿大"),("us","美國")], f_btn="看我的分數",
  f_fine="我們只讀你公開的首頁，不會在你的網站安裝任何東西。",
  prog_h="正在檢查你的網站…", prog=["打開你的首頁","量速度和頁面重量","讀標題、主標題和 schema","檢查 AI 搜尋能不能讀","9 項打分數"],
  pains_eb="為什麼重要", pains_h="多數在地商家的網站，正在默默流失客人", pains_p="不是生意不好，是網站太慢、說不清楚，或在客人現在找店的地方看不到你。",
  pains=[("53%","手機太慢就走","手機網頁載入超過 3 秒，超過一半的人會直接離開。","資料來源：Google / SOASTA"),
         ("76%","一天內上門","用手機搜尋附近商家的人，有 76% 在一天內去了某一家店。他們找到的是你，還是同行？","資料來源：Google"),
         ("AI","先問 ChatGPT","越來越多客人直接問 ChatGPT、Gemini 該找誰。AI 讀不懂你的網站，就不會推薦你。","")],
  show_tag="真實報告・真實資料", show_h="你的分數、哪裡有問題、先修哪裡",
  show_p="這是 NearScore 幫列治文 TTOP Chicken 跑出的真實報告，每個數字都來自即時檢查他們的首頁。",
  callouts=[("百分制分數，白話解釋","每一項都有紅黃綠燈號，一句話說明對客人有什麼影響。"),
            ("最該先修的那一項","最弱的項目放在最上面，附上具體修法，知道從哪裡開始。"),
            ("連 AI 搜尋一起檢查","檢查 ChatGPT、Perplexity 和 Google AI 讀不讀得到你的網站，大部分健檢工具沒有這項。")],
  show_btn="打開樣本報告",
  checks_eb="檢查什麼", checks_h="9 項檢查、100 分，全部來自你的網站",
  checks_p="每一分都來自實際測試你的首頁。有兩項需要 Google 商家資料，接上之前我們會標示出來、不計入分數，絕不用猜的。",
  checks=[("手機載入速度",15,"目前量伺服器回應和頁面重量；Google 完整手機速度測試即將推出。"),
          ("手機版好不好用",10,"手機版面、能不能放大、好不好讀和按。"),
          ("Google 商家檔案",15,"Google 商家上的評論、照片、營業時間。","soon"),
          ("網站上的地圖",5,"有沒有 Google 地圖，讓客人知道你在哪。"),
          ("地區和行業關鍵字",15,"標題、主標題、描述和 schema 有沒有寫城市和行業。"),
          ("AI 搜尋看得到你嗎",10,"有沒有擋 AI 爬蟲、結構化資料、常見問題、文字讀不讀得到。"),
          ("SEO 基本功",10,"HTTPS、sitemap、標題、描述、一個 H1、圖片 alt。"),
          ("好不好聯絡、預約",10,"一按撥號、表單或預約連結、上方有沒有明顯按鈕。"),
          ("和附近同行比",10,"附近同行的表現和你比起來如何。","soon")],
  soon="即將推出・目前不計分",
  cmp_eb="哪裡不一樣", cmp_h="別的健檢工具是做給行銷人員的，NearScore 是做給老闆的。",
  cmp_cols=["","NearScore","HubSpot Website Grader","Owner.com Grader","Semrush SEO Checker"],
  cmp_rows=[("為誰設計","在地服務業和餐廳","所有網站","餐廳","SEO 專業人員"),
            ("檢查時納入你的城市和行業","有","沒有","有","沒有"),
            ("檢查 AI 搜尋讀不讀得到","有","公開項目沒有","公開項目沒有","公開項目沒有"),
            ("先看分數、不用先留 Email","可以，摘要立刻看","不行，要先留 Email","只要網址","未公開"),
            ("中文報告（繁體）","有","沒有","沒有","沒有"),
            ("看完報告的下一步","免費的改版即時預覽","分享報告","預約業務通話","付費方案")],
  cmp_note="依各工具公開頁面整理，2026 年 12 月查核。",
  story_eb="適合誰", story_h="給忙到沒時間學 SEO 的老闆",
  story_p="水電、咖啡店、診所、髮廊、裝修。只要客人會在 Google 或地圖上找你，NearScore 就用白話告訴你，什麼在幫你、什麼在扯後腿。",
  story_li=["沒有術語，每一項都說明對客人的影響。","不用跟業務通電話，手機上就能看完。","中英雙語，隨時切換。"],
  story_btn="檢查我的網站",
  how_eb="怎麼用", how_h="一分鐘，三個步驟",
  steps=[("步驟 1","輸入網址","你的網址、城市和行業，就這樣。"),
         ("步驟 2","拿到分數","我們即時測試你的首頁，9 項打出百分制分數。"),
         ("步驟 3","自己修，或找人幫忙","留 Email 看完整修正清單，或拿一份免費改版預覽。")],
  faq_eb="常見問題", faq_h="常見問題",
  faq=[("NearScore 真的免費嗎？","真的。分數、9 項檢查和完整修正清單都免費，不用註冊、不用信用卡。"),
       ("到底檢查哪些東西？","你公開的首頁：速度和頁面重量、手機設定、Google 地圖、標題主標題描述有沒有寫城市和行業、結構化資料、robots.txt 有沒有擋 AI 爬蟲、HTTPS 和 sitemap 等 SEO 基本功，以及打電話或預約方不方便。"),
       ("為什麼有兩項「即將推出」？","Google 商家檔案和附近同行比較需要 Google 的商家資料。接上之前我們不用猜的，這兩項不計入分數，你的分數只來自真正量到的項目。"),
       ("你們會寄信或打電話給我嗎？","不會自動寄任何東西。如果你留 Email 看完整報告，SwiftLift 或 SwiftSite 可能會就這份報告聯絡你一次，就這樣。"),
       ("我的網址和 Email 會怎麼用？","我們保存報告讓你可以回來看，保存 Email 只為了聯絡你一次，絕不賣給別人。想刪除隨時用意見表單告訴我們。"),
       ("分數低，代表我的網站很爛嗎？","不一定。很多好看的網站少了客人和 Google 需要的基本功，例如一按撥號、標題寫城市。大部分修正都很小。")],
  fb_eb="測試版意見", fb_h="幫我們把它做得更好", fb_p="哪裡壞了、看不懂、或少了什麼？每一則我們都會看。",
  fb_kind="類型", kinds=[("feedback","意見"),("bug","問題回報"),("idea","功能建議"),("other","其他")],
  fb_msg="內容", fb_name="名字（選填）", fb_email="Email（選填）", fb_btn="送出",
  ft_h="一分鐘，看看你在附近排第幾。", ft_btn="檢查我的網站",
  ft_cols=[("產品",[("#how","怎麼用"),("#checks","檢查什麼"),(f"/zh/report/?id={SAMPLE_ID}","樣本報告")]),
           ("免費預覽",[("https://swiftlift.app/?utm_source=nearscore","SwiftLift（美國）"),("https://swiftsite.ca/?utm_source=nearscore","SwiftSite（加拿大）")]),
           ("協助",[("#faq","常見問題"),("#feedback","給我們意見"),("/","English")])],
  ft_copy="© 2026 NearScore・SwiftLift 與 SwiftSite 的免費工具",
  rp_title="你的 NearScore 網站健檢報告",
),
}

FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,600;12..96,700;12..96,800&family=Noto+Sans+TC:wght@500;700;900&display=swap" rel="stylesheet">'
ICONS = ('<link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" href="/favicon.svg" type="image/svg+xml">'
         '<link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest"><meta name="theme-color" content="#2b3bff">')

def head(s, title, desc, canonical, alt_en, alt_zh, extra="", noindex=False):
    return f'''<!doctype html><html lang="{s["lang"]}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title><meta name="description" content="{desc}">
{'<meta name="robots" content="noindex">' if noindex else ''}
<link rel="canonical" href="{canonical}">
<link rel="alternate" hreflang="en" href="{alt_en}"><link rel="alternate" hreflang="zh-Hant" href="{alt_zh}"><link rel="alternate" hreflang="x-default" href="{alt_en}">
<meta property="og:type" content="website"><meta property="og:site_name" content="NearScore"><meta property="og:title" content="{title}"><meta property="og:description" content="{desc}">
<meta property="og:url" content="{canonical}"><meta property="og:image" content="{BASE}/images/og-nearscore.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{title}"><meta name="twitter:description" content="{desc}"><meta name="twitter:image" content="{BASE}/images/og-nearscore.jpg">
{ICONS}{FONTS}<link rel="stylesheet" href="/assets/site.css?v={V}">{extra}</head>'''

def header(s, k):
    nav = "".join(f'<a href="{h}">{t}</a>' for h, t in s["nav"])
    en_cur = ' aria-current="page"' if k == "en" else ""
    zh_cur = ' aria-current="page"' if k == "zh" else ""
    home = s["path"]
    return f'''<div class="beta" role="note">{s["beta"]}</div>
<header class="hdr"><div class="wrap"><a class="logo" href="{home}" aria-label="NearScore home"><img src="/brand/logo.svg" alt="NearScore" width="276" height="52"></a>
<nav class="nav" aria-label="Main">{nav}</nav>
<div class="lang" aria-label="Language"><a href="/"{en_cur} lang="en">EN</a><a href="/zh/"{zh_cur} lang="zh-Hant">中文</a></div>
<a class="btn btn-primary" href="{home}#check">{s["navcta"]}</a></div></header>'''

def footer(s, k):
    cols = "".join(f'<div><b>{t}</b>' + "".join(f'<a href="{h}">{x}</a>' for h, x in links) + '</div>' for t, links in s["ft_cols"])
    return f'''<footer class="foot"><div class="wrap"><div class="foot-card">
<img class="giant" src="/brand/mark-white.svg" alt="" aria-hidden="true">
<div class="foot-top"><div><h2>{s["ft_h"]}</h2><a class="btn btn-white" href="{s["path"]}#check">{s["ft_btn"]}</a></div><div class="foot-links">{cols}</div></div>
<div class="foot-bottom"><img src="/brand/logo-white.svg" alt="NearScore" width="212" height="40"><span>{s["ft_copy"]}</span></div>
</div></div></footer>'''

def landing(k):
    s = S[k]
    other = "zh" if k == "en" else "en"
    url = BASE + s["path"]
    faq_ld = {"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":q,"acceptedAnswer":{"@type":"Answer","text":a}} for q,a in s["faq"]]}
    app_ld = {"@context":"https://schema.org","@type":"WebApplication","name":"NearScore","alternateName":"NearScore 網站健檢","url":url,"applicationCategory":"BusinessApplication","operatingSystem":"Web",
              "description":s["desc"],"inLanguage":s["lang"],"offers":{"@type":"Offer","price":"0","priceCurrency":"USD"},"publisher":{"@type":"Organization","name":"SwiftLift","url":"https://swiftlift.app"}}
    ld = f'<script type="application/ld+json">{json.dumps(app_ld, ensure_ascii=False)}</script><script type="application/ld+json">{json.dumps(faq_ld, ensure_ascii=False)}</script>'
    pre = '<link rel="preload" as="image" href="/images/restaurant-owner-checks-website-score.webp" fetchpriority="high">'
    chips = "".join(f'<span>{ICON["check"]}{c}</span>' for c in s["chips"])
    mk = "".join(f'<option value="{v}">{t}</option>' for v, t in s["mk"])
    prog = "".join(f'<li><i></i>{p}</li>' for p in s["prog"])
    pains = "".join(f'<div class="pain rv"><b class="num">{n}</b><h3>{h}</h3><p>{p}</p>{f"<small>{src}</small>" if src else ""}</div>' for n,h,p,src in s["pains"])
    callouts = "".join(f'<li><img src="/brand/mark.svg" alt="" aria-hidden="true"><div><b>{h}</b><span>{p}</span></div></li>' for h,p in s["callouts"])
    checks = ""
    soon_tag = f'<span class="soon-tag">{s["soon"]}</span>'
    for c in s["checks"]:
        soon = len(c) > 3
        checks += f'<div class="check rv{" soon" if soon else ""}"><h3>{c[0]}</h3><span class="pts num">{c[1]} {"pts" if k=="en" else "分"}</span><p>{c[2]}</p>{soon_tag if soon else ""}</div>'
    thead = "".join(f'<th{" class=us" if i==1 else ""} scope="col">{c}</th>' for i, c in enumerate(s["cmp_cols"]))
    def cell(i, v):
        cls = "us" if i == 1 else ""
        if v in ("Yes","有") or v.startswith("Yes") or v.startswith("可以"): v = f'<span class="y">{v}</span>'
        elif v in ("No","沒有") or v.startswith("No,") or v.startswith("不行"): v = f'<span class="n">{v}</span>'
        return f'<td class="{cls}">{v}</td>' if i else f'<th scope="row">{v}</th>'
    rows = "".join("<tr>" + "".join(cell(i, v) for i, v in enumerate(r)) + "</tr>" for r in s["cmp_rows"])
    story_li = "".join(f'<li><img src="/brand/mark-white.svg" alt="" aria-hidden="true">{x}</li>' for x in s["story_li"])
    steps = "".join(f'<div class="step rv"><b>{a}</b><h3>{b}</h3><p>{c}</p></div>' for a,b,c in s["steps"])
    faq = "".join(f'<details><summary>{q}</summary><p>{a}</p></details>' for q,a in s["faq"])
    kinds = "".join(f'<option value="{v}">{t}</option>' for v,t in s["kinds"])
    sample = (s["path"] if k=="zh" else "/") + f"report/?id={SAMPLE_ID}"
    html = head(s, s["title"], s["desc"], url, BASE + "/", BASE + "/zh/", pre + ld) + f'''
<body>{header(s, k)}
<main>
<section class="hero" id="check" aria-label="NearScore">
  <div class="slides">
    <div class="slide generic on" data-cap="{s["caps"][0]}"><div class="grid"></div><img class="shot" src="/images/nearscore-report-ttop-desktop.webp" alt="{s["alts"][0]}" width="1343" height="840"></div>
    <div class="slide" data-cap="{s["caps"][1]}"><img src="/images/restaurant-owner-checks-website-score.webp" alt="{s["alts"][1]}" width="1427" height="950" fetchpriority="high"></div>
    <div class="slide" data-cap="{s["caps"][2]}"><img src="/images/plumber-reads-website-report-in-van.webp" alt="{s["alts"][2]}" width="1427" height="950" loading="lazy"></div>
  </div>
  <div class="wrap hero-in">
    <div><h1>{s["h1"]}</h1><p class="lead">{s["lead"]}</p><div class="meta">{chips}</div>
    <form class="card-form" id="grade-form" novalidate>
      <label class="field"><span>{s["f_url"]} *</span><input name="url" inputmode="url" autocomplete="url" placeholder="{s["f_url_ph"]}" required></label>
      <div class="row3"><label class="field"><span>{s["f_city"]} *</span><input name="city" autocomplete="address-level2" placeholder="{s["f_city_ph"]}" required></label>
      <label class="field"><span>{s["f_ind"]} *</span><input name="industry" placeholder="{s["f_ind_ph"]}" required></label>
      <label class="field"><span>{s["f_mk"]}</span><select name="market">{mk}</select></label></div>
      <input type="hidden" name="business" value="">
      <button class="btn btn-primary" type="submit">{s["f_btn"]}</button>
      <p class="err" role="alert"></p><p class="fine">{s["f_fine"]}</p>
    </form></div>
  </div>
  <div class="dots" role="tablist"><button aria-label="1"></button><button aria-label="2"></button><button aria-label="3"></button></div>
  <div class="slide-cap"></div>
</section>

<section id="why"><div class="wrap">
  <div class="sec-h rv"><span class="eyebrow">{s["pains_eb"]}</span><h2>{s["pains_h"]}</h2><p>{s["pains_p"]}</p></div>
  <div class="pains">{pains}</div>
</div></section>

<section class="show" id="sample"><div class="wrap show-grid">
  <div class="rv"><div class="browser"><div class="bar"><i></i><i></i><i></i><span>nearscore · ttopchicken.com</span></div>
    <img src="/images/nearscore-report-ttop-desktop.webp" alt="{s["alts"][0]}" width="1343" height="840" loading="lazy"></div>
    <div class="phone"><img src="/images/nearscore-report-ttop-mobile.webp" alt="{s["alts"][0]}" width="408" height="840" loading="lazy"></div></div>
  <div class="rv"><span class="tag">{s["show_tag"]}</span><h2 style="font-size:clamp(30px,3.4vw,44px)">{s["show_h"]}</h2><p style="color:var(--ink-2)">{s["show_p"]}</p>
    <ul class="callouts">{callouts}</ul><p style="margin-top:26px"><a class="btn btn-ink" href="{sample}">{s["show_btn"]}</a></p></div>
</div></section>

<section id="checks"><div class="wrap">
  <div class="sec-h rv"><span class="eyebrow">{s["checks_eb"]}</span><h2>{s["checks_h"]}</h2><p>{s["checks_p"]}</p></div>
  <div class="checks">{checks}</div>
</div></section>

<section id="compare" style="padding-top:0"><div class="wrap">
  <div class="sec-h rv"><span class="eyebrow">{s["cmp_eb"]}</span><h2>{s["cmp_h"]}</h2></div>
  <div class="cmp-wrap rv"><table class="cmp"><thead><tr>{thead}</tr></thead><tbody>{rows}</tbody></table></div>
  <p class="cmp-note">{s["cmp_note"]}</p>
</div></section>

<section id="who" style="padding-top:0"><div class="wrap"><div class="story rv">
  <img src="/images/salon-owner-reviews-website-report.webp" alt="{"Salon owner reviewing her website report on a tablet at the front desk" if k=="en" else "髮廊老闆在櫃台用平板看網站報告"}" width="1427" height="950" loading="lazy">
  <div class="txt"><span class="eyebrow" style="color:#9aa4ff">{s["story_eb"]}</span><h2 style="margin-top:12px">{s["story_h"]}</h2><p>{s["story_p"]}</p><ul>{story_li}</ul><p><a class="btn btn-white" href="#check">{s["story_btn"]}</a></p></div>
</div></div></section>

<section id="how" style="padding-top:0"><div class="wrap">
  <div class="sec-h rv"><span class="eyebrow">{s["how_eb"]}</span><h2>{s["how_h"]}</h2></div>
  <div class="steps">{steps}</div>
</div></section>

<section id="faq" style="padding-top:0"><div class="wrap">
  <div class="sec-h rv"><span class="eyebrow">{s["faq_eb"]}</span><h2>{s["faq_h"]}</h2></div>
  <div class="faq">{faq}</div>
</div></section>

<section id="feedback" style="padding-top:0"><div class="wrap fb">
  <div class="rv"><span class="eyebrow">{s["fb_eb"]}</span><h2 style="font-size:clamp(28px,3vw,40px);margin-top:12px">{s["fb_h"]}</h2><p style="color:var(--ink-2)">{s["fb_p"]}</p></div>
  <form class="feedback rv" data-source="landing" novalidate>
    <label class="field"><span>{s["fb_kind"]}</span><select name="kind">{kinds}</select></label>
    <label class="field"><span>{s["fb_msg"]} *</span><textarea name="message" required maxlength="4000"></textarea></label>
    <div class="row2"><label class="field"><span>{s["fb_name"]}</span><input name="name" maxlength="80" autocomplete="name"></label>
    <label class="field"><span>{s["fb_email"]}</span><input name="email" type="email" maxlength="120" autocomplete="email"></label></div>
    <div class="hp" aria-hidden="true"><input name="company" tabindex="-1" autocomplete="off"></div>
    <button class="btn btn-primary" type="submit">{s["fb_btn"]}</button><p class="err" role="alert"></p><p class="ok" role="status"></p>
  </form>
</div></section>
</main>
{footer(s, k)}
<div class="ovl" id="progress" role="dialog" aria-modal="true" aria-label="{s["prog_h"]}"><div class="box"><h3>{s["prog_h"]}</h3><ol>{prog}</ol></div></div>
<script src="/assets/app.js?v={V}" defer></script>
</body></html>'''
    out = os.path.join(PUB, s["path"].strip("/"), "index.html")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, "w").write(html)

def report(k):
    s = S[k]
    p = s["path"] + "report/"
    html = head(s, s["rp_title"] + " · NearScore", s["desc"], BASE + p, BASE + "/report/", BASE + "/zh/report/", noindex=True) + f'''
<body>{header(s, k)}<main id="report" aria-live="polite"><div class="wrap" style="padding:80px 0"><p>{"Loading your report…" if k=="en" else "報告載入中…"}</p></div></main>
<section id="feedback" style="padding-top:0"><div class="wrap fb">
  <div><span class="eyebrow">{s["fb_eb"]}</span><h2 style="font-size:clamp(26px,3vw,36px);margin-top:12px">{s["fb_h"]}</h2><p style="color:var(--ink-2)">{s["fb_p"]}</p></div>
  <form class="feedback" data-source="app" novalidate>
    <label class="field"><span>{s["fb_kind"]}</span><select name="kind">{"".join(f'<option value="{v}">{t}</option>' for v,t in s["kinds"])}</select></label>
    <label class="field"><span>{s["fb_msg"]} *</span><textarea name="message" required maxlength="4000"></textarea></label>
    <div class="row2"><label class="field"><span>{s["fb_name"]}</span><input name="name" maxlength="80"></label><label class="field"><span>{s["fb_email"]}</span><input name="email" type="email" maxlength="120"></label></div>
    <div class="hp" aria-hidden="true"><input name="company" tabindex="-1" autocomplete="off"></div>
    <button class="btn btn-primary" type="submit">{s["fb_btn"]}</button><p class="err" role="alert"></p><p class="ok" role="status"></p>
  </form></div></section>
{footer(s, k)}<script src="/assets/app.js?v={V}" defer></script></body></html>'''
    out = os.path.join(PUB, p.strip("/"), "index.html")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, "w").write(html)

for k in S:
    landing(k); report(k)
open(os.path.join(PUB, "robots.txt"), "w").write(f"User-agent: *\nAllow: /\nDisallow: /report/\nDisallow: /zh/report/\n\nSitemap: {BASE}/sitemap.xml\n")
open(os.path.join(PUB, "sitemap.xml"), "w").write(f'''<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
<url><loc>{BASE}/</loc><xhtml:link rel="alternate" hreflang="en" href="{BASE}/"/><xhtml:link rel="alternate" hreflang="zh-Hant" href="{BASE}/zh/"/><changefreq>weekly</changefreq></url>
<url><loc>{BASE}/zh/</loc><xhtml:link rel="alternate" hreflang="en" href="{BASE}/"/><xhtml:link rel="alternate" hreflang="zh-Hant" href="{BASE}/zh/"/><changefreq>weekly</changefreq></url>
</urlset>
''')
open(os.path.join(PUB, "site.webmanifest"), "w").write(json.dumps({"name":"NearScore","short_name":"NearScore","start_url":"/","display":"standalone","background_color":"#f7f6f2","theme_color":"#2b3bff",
  "icons":[{"src":"/icon-192.png","sizes":"192x192","type":"image/png"},{"src":"/icon-512.png","sizes":"512x512","type":"image/png"},{"src":"/icon-512.png","sizes":"512x512","type":"image/png","purpose":"maskable"}]}, indent=1))
print("built", BASE, SAMPLE_ID)
