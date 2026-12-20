## Context

第一部分（change `40-email-notifications`）做好了寄信模組（`ApiDeps.email`、Resend）、React Email 的共用外框 `EmailLayout` 與帳號安全通知。`createNotification` 已經處理每種類型的開關、管道、24 小時一則與勿擾時段（每週摘要延到時段結束，寫進 `notifications.scheduled_at`）。資料庫已有 pg_cron（清除 90 天前的通知）。

## Goals / Non-Goals

**Goals**

- 使用者時區每週一 07:00 起一小時內產生上週摘要並寄出（NFR-NOTI-01）
- 摘要內容照設計稿 27-04d，用語正面
- 一鍵退訂免登入、帶簽章、只能用一次（NFR-NOTI-04）

**Non-Goals**

- 見 proposal

## Decisions

### 排程：pg_cron 每 15 分鐘經 pg_net 呼叫 api 函式

使用者 2026-12-20 決定用 pg_cron＋pg_net。時區不同，週一 07:00 的時間點不一樣，所以排程不在固定時間只跑一次，而是每 15 分鐘呼叫 `POST /api/v1/internal/weekly-summary`，由資料庫函式 `weekly_summary_due_users` 找出「使用者時區今天是週一、已過 07:00、還沒有上週摘要」的人。15 分鐘讓整點與半點時區都能在 1 小時內寄完。

呼叫的網址與密鑰放在 Vault（`weekly_summary_url`、`cron_secret`），任一個沒設定時排程什麼都不做，本機與還沒設定的專案不會出錯。api 端比對 `CRON_SECRET`（Edge Function secret，與 Vault 的 `cron_secret` 相同），沒設定時一律拒絕。這個端點不列在 OpenAPI 文件。

### 每人每週一筆 `internal.weekly_summaries`

產生時寫入一筆（主鍵 user_id＋week_start），同一週不會再產生；上週沒運動、使用者關閉每週摘要時也寫一筆，只是不發。摘要統計（`weekly_summary_stats` 的結果）存在這一筆，寄信時用它產生內容，不必重算。

寄信時間 `email_due_at`：每週摘要的管道含信箱時，用 `createNotification` 排定的時間（勿擾時段結束），否則為 null。寄出後記 `emailed_at`；失敗累計 `email_attempts`，3 次後不再重試。每次排程最多產生 50 份、寄 50 封，兩封之間等 600 ms（Resend 免費方案每秒 2 個請求）。

`createNotification` 原本只回傳 id，新增 `createNotificationDetailed` 一併回傳管道與排定時間，`createNotification` 改成呼叫它。

### 摘要內容

`public.weekly_summary_stats(user, week_start)` 一次算出：

- 這週與前一週的次數、距離、移動時間，以及跑步的移動時間與距離（算平均配速）
- 這週破的個人紀錄：到這週結束為止的最佳紀錄（同值取較早的一筆，與 `internal.personal_records` 相同）落在這週，且之前已有可比較的紀錄（第一筆不算，FR-TRD-05）
- 連續達成每週目標的週數：一週有運動的天數 ≥ 那一週的目標（`weekly_goal_changes`；比第一筆變更更早的週用第一筆，沒有變更時用目前的目標）。這是 #169 改過的 FR-TRD-06 定義；目前趨勢頁的 `internal.personal_records` 仍用舊算法（紀錄筆數、目前的目標），#169 實作時會改

文字在 `_shared/email/weeklySummaryContent.ts`：比較句只寫進步（距離多 0.1 公里以上、配速快 1 秒以上），連續 2 週以上才列「連續運動」。

### 退訂 token：HMAC 簽章＋用過的 nonce

使用者 2026-12-20 決定照規格字面做。token 為 `base64url(JSON {u, t, n, e}).base64url(HMAC-SHA256)`，金鑰是 Edge Function secret `UNSUBSCRIBE_SECRET`，30 天到期。驗證簽章與期限後，資料庫函式 `unsubscribe_weekly_summary_email` 在同一個交易裡記下 nonce（`internal.used_unsubscribe_tokens`，主鍵衝突就是用過）並移除每週摘要的 `email` 管道。沒有存過通知設定時建立一筆，勿擾時段寫預設的 22:00–08:00，避免「有一筆設定」被當成沒有勿擾時段。

簽章不符、過期、用過一律回傳 `unsubscribe_link_invalid`（410），不透露原因。`UNSUBSCRIBE_SECRET` 或 `APP_URL` 沒設定時不寄摘要信（信中必須附退訂），App 內照常。

### 退訂結果頁在前端，開啟後才送 POST

信中的連結是前端 `/unsubscribe?token=…`，頁面開啟後呼叫 `POST /api/v1/notifications/unsubscribe`。信箱服務的連結掃描只會 GET 頁面，不會用掉 token。頁面用 `useQuery`（不重試、不重新取得），StrictMode 重複掛載也只送一次，做法同驗證信箱頁。

## Implementation Contract

- `POST /api/v1/internal/weekly-summary`：`Authorization: Bearer <CRON_SECRET>`，回傳 `{ generated, emailed, failed }`；不在 OpenAPI 文件
- `POST /api/v1/notifications/unsubscribe`：免登入，body `{ token }`，回傳 `{ maskedEmail }`；錯誤 `invalid_request`、`unsubscribe_link_invalid`
- 資料庫函式（只給 service role）：`weekly_summary_stats`、`weekly_summary_due_users`、`claim_weekly_summary`、`weekly_summary_due_emails`、`mark_weekly_summary_email`、`unsubscribe_weekly_summary_email`
- 設定：Edge Function secret `CRON_SECRET`、`UNSUBSCRIBE_SECRET`（各至少 32 字元）；Vault secret `weekly_summary_url`、`cron_secret`

## Risks / Trade-offs

- pg_net 的請求逾時設 120 秒；排程每 15 分鐘一次，前一次還沒跑完時可能重疊。`claim_weekly_summary` 的主鍵與 `createNotification` 的 24 小時一則擋住重複產生；同一封信在極短時間內被兩次排程同時寄出的機會很小，可以接受
- 週一整天排程都沒跑（例如 Supabase 停機）時，那週不補發
- Resend 免費方案每天 100 封，與驗證信、帳號安全信共用
