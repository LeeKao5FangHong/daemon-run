## Context

- #37 已完成通知中心、鈴鐺、通知設定與 `createNotification`（supabase/functions/_shared/notify.ts）；徽章已經呼叫它（supabase/functions/_shared/badges.ts 的 `evaluateBadges`）。`notify.ts` 的 `DEFAULT_TYPE_PREFS` 目前把 `weekly_summary` 預設為 `in_app` 與 `email`。
- 通知設定頁（src/features/notify/components/NotificationSettingsPage.tsx）在使用者沒存過某類型時，把該類型可用的管道全部當成已勾選；`GET /me/notification-prefs`（supabase/functions/api/services/account.ts 的 `toPrefs`）只回傳存過的類型與帳號安全。
- 新增紀錄的共用流程 `saveNewActivity`（supabase/functions/_shared/createActivity.ts）已算出 `brokenRecords`，但沒有建立通知。手動輸入、GPX 匯入、GPS 上傳都經過它（supabase/functions/api/services/activityWrites.ts）。
- `notifications` 資料表已有 `channels`、`scheduled_at`、`sent_at`；pg_cron 已啟用（supabase/migrations/20261209010000_purge_old_notifications.sql）。
- 趨勢已有 SQL 函式：`internal.period_totals(user, from, to)` 算區間總量、`internal.personal_records(user)` 算個人紀錄與持續運動週數（supabase/migrations/20261203110000_create_trend_functions.sql）。
- #111 已在 Resend 驗證 `daemon-run.app`；`RESEND_API_KEY` 只放在 shell 與 Supabase secrets（supabase/README.md「寄信」）。免費方案每天 100 封、每月 3,000 封，與 Supabase Auth 的驗證信共用；Supabase Auth 寄信上限設為每小時 30 封（#40 留言）。
- 帳號安全信（新裝置登入、密碼變更、帳號待刪除）已由 #185（change `40-email-notifications`）完成：`_shared/accountSecurity.ts` 的 `notifyAccountSecurity` 在操作當下建立 App 內通知並直接寄信；寄信模組 `_shared/email/sender.ts`（`deps.email`）、React Email 範本與共用外框 `_shared/email/EmailLayout.tsx`、前端網址 `APP_URL`（`deps.appUrl`）。本 change 沿用這些，不另做帳號安全信。
- 設計稿：Penpot「#27 通知」的 27-04c1、27-04c3、27-04d（信件）、27-05a/b/c（退訂頁，手機與電腦）。

## Goals / Non-Goals

**Goals:**

- 個人紀錄通知、每週摘要（App 內與信箱）、每週摘要的一鍵退訂。
- 每週摘要信經過佇列寄出，失敗會重試，不重複寄送。
- 每週摘要信不會用光 Resend 每日額度，驗證信與帳號安全信一定寄得出去。

**Non-Goals:**

- 帳號安全信：#185 已完成（含新裝置登入），本 change 不改。
- 運動提醒、本週目標提醒、循序漸進提醒（FR-NOTI-08，後續）；閒置詢問、自動結束（FR-NOTI-09，後續）；推播（規格不做）。
- 把每週摘要信分散到一週寄出、縮小寄送對象、改用其他寄信服務、升級 Resend：討論後不採用（見 Decisions「每週摘要信的寄送量」）。
- 修改已存過的通知設定：只改沒存過時的預設。
- 帳號期滿後的永久刪除排程：不屬於通知。
- 「信箱尚未驗證」設定畫面（27-03c）：#37 已決定不做，註冊時就要驗證信箱。
- 驗證信與重設密碼驗證碼信：已由 #111 透過 Supabase Auth SMTP 寄送，不改。

## Decisions

### 每週摘要信的寄送量

Resend 免費方案每天 100 封，與驗證信共用。使用者決定採用「預設關閉＋每日上限」：

- **預設關閉**：`DEFAULT_TYPE_PREFS.weekly_summary` 改為 `{ enabled: true, channels: ['in_app'] }`。`toPrefs` 對沒存過的 `weekly_summary` 回傳這個預設（從 `notify.ts` 匯出，前後端預設只有一個來源）；通知設定頁改成「沒存過時用 API 回傳值，API 沒回傳時才用各類型的預設管道」，`TYPES` 把「可用管道」與「預設管道」分開。
- **每日上限**：常數 `WEEKLY_SUMMARY_EMAIL_DAILY_LIMIT = 70`（100 封扣掉保留給 Supabase Auth 與帳號安全信的 30 封）。Supabase Auth 的信由 Supabase 直接寄出、我們數不到，所以用「保留量」而不是「今天已寄總數」控制。
- **在建立時決定管道**：每週摘要排程在建立通知前，先算「過去 24 小時已建立、`channels` 含 `email` 的 `weekly_summary` 數」，剩餘名額依 `auth.users.last_sign_in_at` 由新到舊分給這批中有開信箱的使用者；超過名額的人呼叫 `createNotification` 時強制只用 `in_app`。這樣 `channels` 記錄的就是實際發送的管道（符合規格資料模型的定義），寄信佇列不需要知道上限。
- 被替代的做法：在寄信時才檢查上限。缺點是超過的信要另外標記「不寄」，而且 `channels` 會和實際不符。
- 上線後在排程的 log 記錄「因上限改為只有 App 內」的人數，作為升級 Resend 的依據。

### 以 `notifications` 當寄件佇列

建立通知（`createNotification`）只寫資料庫，不直接寄信；寄信由排程統一處理。待寄條件：`'email' = any(channels)`、`sent_at is null`、`coalesce(scheduled_at, created_at) <= now()`、使用者 `email_confirmed_at` 不為空。寄出後寫 `sent_at`。

- 好處：勿擾時段延後（AC-NOTI-07）與失敗重試。
- 只認領每週摘要：帳號安全信由 #185 在操作當下直接寄出，它建立的 `account_security` 通知也帶信箱管道且 `sent_at` 為空，認領函式若也認領會再寄一次，所以只認領 `weekly_summary`（待寄索引同樣只含這個類型）。組不出信件的通知（資料不完整）寫入新增的 `email_skipped_at` 後不再認領，不放回佇列，免得一直佔住每次 50 則的認領名額。
- 不重複寄：每次排程先以 `update ... set dispatching_at = now() where id in (select ... for update skip locked limit 50) returning *` 認領，寄出後寫 `sent_at`；認領超過 15 分鐘未完成的可被下一次重新認領。新增 `dispatching_at` 欄位。信已寄出但寫入 `sent_at` 失敗時重試 3 次，仍失敗才記錄錯誤，不放回佇列，同一批其他信照常處理。組信前先檢查 `payload` 是否為完整的每週摘要數字，不完整時直接寫 `email_skipped_at`，不存退訂 token。
- 信箱未驗證：一直留在佇列不寄；90 天後隨通知清除。`sent_at` 只代表信件已寄出，App 內是否可見仍只看 `scheduled_at`（#37 的列表條件不變）。
- 被替代的做法：每週摘要也在建立時同步寄出。缺點是勿擾延後還是要排程，而且一次排程要寄上百封。

### 排程入口

pg_cron 透過 pg_net 呼叫 `api` Edge Function 的兩個內部路由，不列在 OpenAPI 文件。`api` 函式的所有路徑都在 `/api/v1` 底下，所以實際路徑是 `/api/v1/internal/jobs/...`：

- `POST /api/v1/internal/jobs/dispatch-emails`：每 5 分鐘（`*/5 * * * *`），滿足 NFR-NOTI-01 的 5 分鐘內送達。
- `POST /api/v1/internal/jobs/weekly-summaries`：每小時整點（`0 * * * *`）。

兩個路由都要求 `Authorization: Bearer <JOBS_SECRET>`，密鑰不符時回 401；完全沒帶 Authorization 的 POST 會先被既有的跨站請求防護擋下（403 `csrf_rejected`），兩種情況都不執行任何工作。有 `JOBS_SECRET` 時開放這兩個路由。寄件佇列另外要有 `RESEND_API_KEY` 與 `APP_URL`，缺一個時 `dispatch-emails` 回 `{ sent: 0, failed: 0, disabled: true }`，不認領任何通知（沒有 `RESEND_API_KEY` 時 `deps.email` 只記錄不寄，照常跑會把摘要信標成已寄出）；`weekly-summaries` 照常建立 App 內摘要，本機沒有寄信金鑰時也看得到。`JOBS_SECRET` 存在 Supabase Vault（pg_cron 讀取）與 Edge Function secrets；本機的環境變數檔由使用者自行設定。排程 migration 從 Vault 讀 Edge Function 網址與密鑰，所以 dev、verify、本機可以共用同一份 migration。

### 每週摘要

- 時間：每小時找出 `profiles.timezone` 當地時間為週一 08:00–08:59 的使用者（docs/specs「每週摘要」）。用整點時區比對，所以非整點時區（例如 +05:30）落在 08:30。
- 範圍：上週一到上週日（使用者時區的 `local_date`），只算未隱藏、未刪除的紀錄；沒有紀錄就不建立。
- 不重複：`createNotification` 的同類型 24 小時上限已能擋住同一週重跑；另在通知加上 `dedupe_key`（例如 `weekly_summary:2026-12-14`）與 `(user_id, dedupe_key)` 唯一索引，排程失敗重跑時也不會重複。
- 內容：次數、熱量、運動時間用 `internal.period_totals`；當週新個人紀錄與持續運動週數用 `internal.personal_records`（FR-TRD-06 的算法），不重寫。不顯示努力值。
- 通知 `body` 存一行摘要文字（App 內顯示），信件需要的數字另存在新增的 `payload jsonb` 欄位，寄信時用來產生 WeeklySummaryEmail。
- 勿擾延後沿用 `createNotification`，不改。
- 一位使用者建立失敗只記錄錯誤，同一個整點的其他人照常建立。
- 先用 `period_totals` 篩出上週有紀錄的人，再計算 `personal_records`。
- `createNotification` 新增選填參數 `channelsOverride`（只能是使用者設定管道的子集），給每日上限使用。

### 個人紀錄通知

`saveNewActivity` 算出 `brokenRecords` 後，若不為空就呼叫 `createNotification({ type: 'personal_record', link: '/history/<activityId>' })`，`body` 列出所有打破的紀錄。失敗用 try/catch 記錄，不影響新增紀錄，做法同 `evaluateBadges`。

### 退訂

- 新增 `email_unsubscribe_tokens`（`token_hash` 主鍵、`user_id`、`notification_id`、`expires_at`、`used_at`）。寄出每週摘要信時產生 32 bytes 隨機 token，只存 SHA-256 雜湊。有效期 30 天（docs/specs 參數表）。
- `POST /api/v1/unsubscribe`（免登入，body `{ token }`）：用一個 SQL 函式在同一個交易內檢查並標記 `used_at`、把 `notification_prefs.type_prefs.weekly_summary.channels` 拿掉 `email`（沒有設定列時以預設值建立）。成功回傳遮罩後的信箱；無效、已用、過期一律回 `410 unsubscribe_link_invalid`，不區分原因。
- 前端：`/unsubscribe?token=...` 是公開路由，放在登入頁的背景（AuthBackground）底下，不放鈴鐺與選單。元件 `UnsubscribeResultPage`（規格元件表）放在 src/features/notify/components/，版面自己寫一個簡單的標題區，不匯入會員功能的 `AuthLayout`（會員的個人資料頁已匯入通知功能，再反向匯入會形成循環相依）；資料走 `notifyApi.unsubscribe` → `api.http.ts` → `apiClient`。進入頁面自動送出一次：用 `useQuery`（`retry: false`、`staleTime`／`gcTime` 為 Infinity），React Strict Mode 重新掛載時共用同一次請求，不會重送。
- 信中連結：`<APP_URL>/unsubscribe?token=...`，沿用 #185 的 Edge Function secret `APP_URL`。

### 信件樣板

- 沿用 #185 的 React Email：`_shared/email/WeeklySummaryEmail.tsx` 用共用外框 `EmailLayout`，退訂連結放在 `footerExtra`；`renderEmail.ts` 的 `renderWeeklySummaryEmail` 輸出 `{ subject, html, text }`。名稱照規格元件表。
- 文字全部是繁體中文，寫在範本內（Edge Function 無法 import 前端 locales）；摘要的文字與 App 內通知共用 `_shared/weeklySummaryText.ts`。
- 寄信用 #185 的 `deps.email`（`_shared/email/sender.ts`）。

## Risks / Trade-offs

- 上限 70、保留 30 是估計值，沒有量測 Supabase Auth 實際寄信量 → 依每週 log 的「因上限只收 App 內」人數與 Resend 後台用量調整；超過時升級 Resend。
- 24 小時視窗以我們自己的建立時間計算，Resend 的每日額度怎麼切日未確認 → 保留量要留有餘裕；實作時查 Resend 文件確認。
- 預設關閉會讓收到摘要信的人變少 → 這是使用者的取捨，通知設定頁可自行開啟。
- pg_net 呼叫 Edge Function 需要專案網址與密鑰存在 Vault → 每個環境（dev、verify）都要手動設定一次，步驟寫進 supabase/README.md；套用 migration 前向使用者確認。
- 時區用整點比對，日光節約切換那週可能延後或提早一小時（沿用 #37 `afterQuietHours` 的已知限制）。
- 寄出後無法收回；佇列的認領機制若有錯可能重複寄 → 以資料庫測試驗證並行認領。
- 信已交給 Resend，但寫入 `sent_at` 重試後仍失敗，或函式在寫入前被中斷（逾時、重新部署）時，15 分鐘後會被重新認領而再寄一次 → 接受這個例外並寫進 spec；寫入失敗會留 log 供追查。要完全避免需要在寄出前就標記，但那樣寄送失敗時會漏寄，影響比重寄大。

## Migration Plan

1. migration：`notifications` 新增 `dispatching_at`、`dedupe_key`、`payload` 與認領函式；新增 `email_unsubscribe_tokens` 與退訂 SQL 函式；只加欄位，舊程式不受影響。
2. 部署 Edge Function（含內部路由與 `JOBS_SECRET`）與前端（預設值、退訂頁）。
3. migration：pg_cron 排程（依賴前兩步）。
4. 回復：`cron.unschedule` 兩個排程即可停止寄信與摘要；新增的欄位與資料表不影響既有功能。

## Open Questions

- 排程放在 Postgres（pg_cron + pg_net）呼叫 Edge Function，屬於 Supabase 上的計算位置選擇。已依此實作並在本機驗證，套用到驗證用專案（tasks 4.3）前請使用者確認。
