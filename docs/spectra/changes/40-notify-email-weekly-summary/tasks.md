## 1. 資料庫

- [x] 1.1 （設計「以 `notifications` 當寄件佇列」）新增 migration：`notifications` 加 `dispatching_at`、`dedupe_key`、`payload`，`(user_id, dedupe_key)` 唯一索引；新增 `email_unsubscribe_tokens` 與只給 service role 執行的認領函式（`for update skip locked`，含超過 15 分鐘的重新認領）。supabase/tests/ 新增測試驗證兩次並行認領不會拿到同一則、只有 `email` 管道且已到排定時間的通知會被認領，以 npm run test:db 通過
- [x] 1.2 （Requirement: Unsubscribing without signing in turns off the weekly summary email (FR-NOTI-04, FR-NOTI-06, NFR-NOTI-04, NFR-COM-02)）新增退訂 SQL 函式：有效 token 在同一交易內標記 `used_at` 並把 `weekly_summary` 的 `email` 管道關閉、`in_app` 不變、沒有設定列時以預設值建立；未知、已用、過期 token 不改任何設定。supabase/tests/ 的測試涵蓋這四種情況，名稱帶 AC-NOTI-06，以 npm run test:db 通過 [after: 1.1]

## 2. 寄信

- [x] 2.1 （設計「信件樣板」）在 supabase/functions/_shared/email/ 用 React Email 建立 `WeeklySummaryEmail`（沿用 #185 的 `EmailLayout`），`renderWeeklySummaryEmail` 輸出 `{ subject, html, text }`，文字為繁體中文；有趨勢連結與退訂連結、不含努力值。帳號安全信由 #185 完成。單元測試以關鍵字斷言驗證，名稱帶 FR-NOTI-06，npm run test 通過
- [x] 2.2 （Requirement: Weekly summary emails are sent from a queue (FR-NOTI-06, NFR-NOTI-01, NFR-NOTI-03)；Requirement: Unverified addresses receive no weekly summary email (FR-NOTI-06)）實作寄信流程：只認領待寄的每週摘要（帳號安全信由 #185 當下寄出）、略過信箱未驗證的使用者、組樣板、經 #185 的 `deps.email` 寄出、成功寫 `sent_at`、失敗清掉 `dispatching_at` 留待重試。單元測試 mock Resend 驗證成功、失敗重試、組不出信件時放棄不重試；未驗證不寄、只有 in_app 不寄、排定時間未到不寄（名稱帶 AC-NOTI-07）由 supabase/tests/notificationEmailQueue.test.ts 驗證；npm run test 與 npm run test:db 通過 [after: 1.1, 2.1]
- [x] 2.3 （Requirement: One-time unsubscribe link in weekly summary emails (FR-NOTI-06, NFR-NOTI-04)）寄出每週摘要信時產生 32 bytes 隨機 token，資料庫只存 SHA-256 雜湊、有效 30 天，連結為 `APP_URL/unsubscribe?token=...`；同一使用者兩封信的 token 不同。單元測試驗證，npm run test 通過 [after: 2.2]

## 3. 通知來源

- [x] 3.1 （Requirement: Breaking a personal record creates an in-app notification (FR-NOTI-01, FR-NOTI-02, FR-NOTI-07)；設計「個人紀錄通知」）`saveNewActivity` 有打破個人紀錄時建立一則 `personal_record` 通知，link 為 `/history/<activityId>`，多項紀錄合為一則；沒破紀錄（含第一筆）不建立；建立失敗不影響新增紀錄。測試名稱帶 AC-NOTI-01、AC-NOTI-02，npm run test 與 npm run test:db 通過
- [x] 3.2 ~~帳號安全信~~：改由 #185（change `40-email-notifications`）完成，合併 dev 時移除本 change 的實作，改用它的 `notifyAccountSecurity`
- [x] 3.3 （Requirement: Weekly summary email is off by default (FR-NOTI-04, FR-NOTI-06)；設計「每週摘要信的寄送量」）`DEFAULT_TYPE_PREFS.weekly_summary` 改為只有 `in_app` 並匯出給 `toPrefs`；`GET /me/notification-prefs` 對沒存過的使用者回傳這個預設，存過的設定照舊。supabase/functions/api/services/ 的測試驗證兩種情況（名稱帶 AC-NOTI-13），npm run test 通過
- [x] 3.4 （Requirement: Weekly summary is created on Monday morning for users who exercised last week (FR-NOTI-06, FR-NOTI-07, NFR-NOTI-01)；Requirement: Weekly summary content (FR-NOTI-06, FR-NOTI-07, NFR-COM-10, NFR-COM-11)；設計「每週摘要」）實作每週摘要：找出當地時間週一 08:00–08:59 的使用者，用 `internal.period_totals` 與 `internal.personal_records` 算上週次數、熱量、運動時間、新個人紀錄、持續運動週數，沒有紀錄不建立，以 `dedupe_key` 防止重複，link 為 `/trends`。測試涵蓋 Asia/Taipei 與 Europe/London 在同一次執行的差異、上週無紀錄、重跑不重複、內容無努力值、關閉信箱仍有 App 內（名稱帶 AC-NOTI-04），npm run test 與 npm run test:db 通過 [after: 1.1, 3.3]
- [x] 3.5 （Requirement: Weekly summary emails have a daily limit (FR-NOTI-06, NFR-NOTI-01)）`createNotification` 新增 `channelsOverride`；每週摘要依過去 24 小時已建立的含信箱摘要數計算剩餘名額（上限 70），依 `last_sign_in_at` 由新到舊分配，超過的人只建立 `in_app`，並在 log 記錄人數。測試涵蓋「已有 68 則、本批 5 人 → 最近登入的 2 人含信箱、其餘 3 人只有 App 內」（名稱帶 AC-NOTI-14）與帳號安全信不受上限影響，npm run test 與 npm run test:db 通過 [after: 3.4]

## 4. API 與排程

- [x] 4.1 （設計「排程入口」）在 `api` Edge Function 新增 `POST /internal/jobs/dispatch-emails` 與 `POST /internal/jobs/weekly-summaries`，要求 `Authorization: Bearer <JOBS_SECRET>`，錯誤密鑰回 401，不列入 OpenAPI。supabase/functions/api/app.test.ts 驗證 401 與正確密鑰會呼叫對應流程；openapi.test.ts 的路由清單不含 /internal，npm run test 通過 [after: 2.3, 3.5]
- [x] 4.2 （設計「退訂」）新增免登入 `POST /api/v1/unsubscribe`，request／response schema 放 src/types/api/notifications.ts；成功回傳遮罩信箱，無效、已用、過期一律 410 `unsubscribe_link_invalid`。openapi.test.ts 加入新路由，路由測試名稱帶 AC-NOTI-06，npm run test 通過 [after: 1.2]
- [x] 4.3 新增 migration：pg_cron 以 pg_net 每 5 分鐘呼叫 dispatch-emails、每小時整點呼叫 weekly-summaries，網址與 `JOBS_SECRET` 從 Vault 讀取；supabase/README.md 補上各環境設定 Vault 與 secrets 的步驟。經使用者同意後套用到驗證用專案，以 `select * from cron.job` 確認兩個排程存在 [after: 4.1]

## 5. 前端

- [x] 5.1 （Requirement: Weekly summary email is off by default (FR-NOTI-04, FR-NOTI-06)）通知設定頁只列各類型的「可用管道」，沒存過時的預設值由 API 回傳（`DEFAULT_TYPE_PREFS`），前端不另存；沒存過設定時每週摘要顯示 App 內勾選、信箱不勾選。NotificationSettingsPage 的元件測試（名稱帶 AC-NOTI-13）驗證這個預設與既有 AC-NOTI-04、AC-NOTI-05 測試仍通過，npm run test 通過 [after: 3.3]
- [x] 5.2 （Requirement: Unsubscribing without signing in turns off the weekly summary email (FR-NOTI-04, FR-NOTI-06, NFR-NOTI-04, NFR-COM-02)）新增公開路由 `/unsubscribe` 與 `UnsubscribeResultPage`（src/features/notify/components/），經 `notifyApi.unsubscribe` 送出一次 token，照設計稿 27-05c 處理中、27-05a 已退訂（遮罩信箱、前往通知設定、回首頁）、27-05b 連結失效；頁首不放鈴鐺與選單；文字在 src/locales/zh-TW.ts。元件測試名稱帶 AC-NOTI-06，驗證三種狀態與只送出一次，npm run test 通過 [after: 4.2]

## 6. 收尾

- [x] 6.1 NFR-COM 檢查：退訂頁在 360 px 與桌機版面正常（NFR-COM-05）、鍵盤可操作且狀態變化有 `aria-live`（NFR-COM-06）、載入中與錯誤有提示（NFR-COM-08）、摘要的週次依使用者時區（NFR-COM-10）、信件與頁面文字為繁體中文（NFR-COM-11）；npm run lint、npm run format:check、npm run typecheck、npm run test 通過 [after: 3.1, 3.2, 4.3, 5.1, 5.2]
- [ ] 6.2 在 dev 專案實際走一次：新增破紀錄的紀錄看到通知並點開詳情、開啟每週摘要信後手動觸發 weekly-summaries 收到摘要信並點退訂；結果（送達時間、SPF／DKIM／DMARC）回報在 #40 [after: 6.1]
- [x] 6.3 處理 verify／review 的建議：每週摘要 `payload` 不完整時直接略過、不存退訂 token；寫入 `sent_at` 失敗時重試 3 次，仍失敗的重寄例外寫進 spec 與 design.md；沒有 `RESEND_API_KEY` 或 `APP_URL` 時只關寄件排程，每週摘要照常建立；SQL 寫死的預設值與 `notify.ts` 互相註明；退訂頁改用常駐的播報區。emailDispatch.test.ts、app.test.ts、notify.test.tsx、UnsubscribeResultPage.test.tsx 補測試，npm run test 通過 [after: 6.1]
