# quiz-bonus-reminder: 啟用步驟（2026-12-18 寫，尚未部署、尚未啟用）

現況：程式、migration、離線測試都已寫好；沒有部署、沒有跑 SQL、沒有排程、沒有寄任何信。

| # | 誰 | 做什麼 | 要 Sony 嗎 |
|---|---|---|---|
| 1 | Sony 點頭 | 批准跑 `supabase/migrations/20261218_quiz_leads_reminder_sent_at.sql`（加 reminder_sent_at 欄位，DDL） | 要（一句話同意） |
| 2 | Claude（核准後） | 用 apply_migration 執行上面的 SQL | 不用 |
| 3 | Sony | 在 Supabase 專案 uzdjwpkgldzhnoxjeyrw 的 Edge Function Secrets 新增 `QUIZ_REMINDER_KEY`（自己產生 32 字元以上隨機字串）。`RESEND_API_KEY` 已存在（send.bluluma.com） | 要（金鑰只有 Sony 貼） |
| 4 | Sony | 確認寄件地址：預設 `Bluluma Design <hello@send.bluluma.com>`，回信 reply-to `sony@bluluma.com`；要改就設 `QUIZ_REMINDER_FROM` / `QUIZ_REMINDER_REPLY_TO` | 要（確認一個地址） |
| 5 | Claude（Sony 說可以部署後） | 部署 edge function `quiz-bonus-reminder`，verify_jwt=false（用 x-reminder-key 驗證） | 要同意部署 |
| 6 | Claude | 乾跑：`POST .../quiz-bonus-reminder` header `x-reminder-key`，body `{}`（預設 dry_run=true）。回傳只有數量和 id，沒有 email。目前資料庫 0 筆符合 | 不用 |
| 7 | Sony | 看乾跑結果（和下方預覽信）OK 後，在 Secrets 設 `QUIZ_REMINDER_LIVE=1`。沒有這個，就算 body 寫 dry_run:false 也不會寄 | 要（第二道保險，只有 Sony 開） |
| 8 | Claude | 排程：每天一次（建議 17:00 UTC，約溫哥華早上 9 點）呼叫 `{"dry_run":false}`。這是建立排程，需要 Sony 明確同意 | 要同意建排程 |

回復：把 `QUIZ_REMINDER_LIVE` 刪掉就立刻停寄；刪排程即可完全停用。reminder_sent_at 欄位留著無害。

已知要 Sony 看一眼的點：
- 類別 `found`（AI Foundations）在前端 BONUS 沒有名稱，信裡暫用「AI Foundations / AI 基礎」，要確認。
- 信署名固定 Bluluma Design（照 task note）；quiz_leads.brand = sonykun 的 lead 也會收到 Bluluma 署名。
- 退訂連結是 GET：有些信箱的安全掃描會預先點連結，可能誤退訂。quiz-api 目前只收 GET，如要改成確認頁要動 quiz-api。
- 已申請提案（proposal_requested_at 有值）的人仍會收到提醒，task note 沒要求排除；要排除請說一聲。
