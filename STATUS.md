# STATUS — score

最後更新：2026-12-16

## 一句話
Bluluma 的雙語 AI Readiness Score 測驗漏斗，加上 NearScore 網站健檢工具（輸入網站產出報告）。

## 正式網址
- https://score.bluluma.com/en 與 https://score.bluluma.com/zh（README 記載）

## 目前狀態
上線（Cloudflare Worker `score`，靜態網站 + 單頁應用 fallback）。

## 已完成的主要功能
- AI Readiness Score v3：雙語測驗漏斗，完整報告免費（2026-11-23 移除 $2.99 付費牆）。
- 報告後有提案表單、優惠券動畫（confetti，尊重 reduced-motion）、頁尾 Bluluma logo 與連結。
- 2026-12-16 新增「AI Foundations」領域（3 題），來源是 AI launch readiness checklist。
- NearScore 網站健檢（2026-12-06 加入）：landing、報告頁、edge function `nearscore-api`（engine 3：依國家偏好的 Places 搜尋、找不到自家商家時用名稱比對備援、PageSpeed 未完成時顯示等待說明、Places 失敗時 GBP / 競爭對手維持 pending）。
- 首頁 hero 以 Hero工廠 H04 重做（2026-12-14），依裝置調整大小，短螢幕內容可完整顯示。

## 已知問題 / 未完成
- repo 內文件沒有列出已知問題或待辦。

## 下一步
- repo 內文件沒有記載下一步。

## 架構與部署
- 靜態網站在 `public/`，以 Cloudflare Worker（static assets，SPA fallback）提供。
- 原始檔在 `src/`（`v3.html` + `build.py` 把資料與 logo 內嵌進 `public/index.html`）。
- 後端：Supabase 專案 `bluluma-central-cms`，資料表 `quiz_leads`，edge function `quiz-api`；NearScore 的 edge function 原始碼也在 repo 內。
- 付款：Stripe Payment Links 設在 `public/index.html` 的 `PAYLINK`（目前完整報告免費）。
- 部署：Cloudflare Workers 匯入此 repo，部署指令 `npx wrangler deploy`。
- 部署目錄是 `./public`，根目錄的 md 檔不會被公開。
