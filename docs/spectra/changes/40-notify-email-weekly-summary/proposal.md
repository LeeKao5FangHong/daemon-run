涵蓋規格：
- `docs/specs/05-notification/notification.md`：FR-NOTI-01、02、04、06、07，AC-NOTI-01、02、04、06、07、13、14，NFR-NOTI-01、03、04
- `docs/specs/shared/nfr-common.md`：NFR-COM-02、05、06、08、10、11

Issue #40，設計 #27（Penpot「#27 通知」的 27-04d、27-05a/b/c）。帳號安全信（#40 第一部分）已由 #185（change `40-email-notifications`）完成，本 change 是第二部分，沿用它的寄信模組與 React Email 外框。

**規格同步修改**：每週摘要的發送時間、內容、信箱預設關閉、寄送上限與退訂連結效期，已在同一分支補進 `docs/specs/05-notification/notification.md`（新增「每週摘要」段落、AC-NOTI-13、AC-NOTI-14、參數四列；AC-NOTI-07 改為勿擾 22:00–09:00、摘要 08:00 延到 09:00）。PR 說明要寫明規格與程式在同一個 PR。

## Why

#37 的通知中心已經接上後端，但通知還沒真正送到使用者手上：破個人紀錄時沒有建立通知（AC-NOTI-01、02 在實機上不成立），信箱管道完全沒有寄信，每週摘要沒有排程，退訂也還沒做。#111 已接好 Resend 與 `daemon-run.app` 網域，但免費方案每天只有 100 封、且與驗證信共用，每週摘要信必須控制寄送量。

## What Changes

- 新增紀錄時若打破個人紀錄，建立一則 `personal_record` 通知，點擊後開啟該筆紀錄的詳情。
- 以 `notifications` 資料表當每週摘要信的寄件佇列：排程每 5 分鐘找出含信箱管道、尚未寄出、已到排定時間、且信箱已驗證的每週摘要，經 #185 的寄信模組寄出後寫入寄出時間。帳號安全信仍由 #185 在操作當下寄出，不經佇列。
- 每週摘要：排程每小時執行，替當地時間為週一 08:00 的使用者建立上週（週一到週日）的摘要；上週沒有紀錄不建立。內容為運動次數、熱量、運動時間、新個人紀錄、持續運動週數。App 內一律建立。
- **每週摘要信預設關閉**：沒有存過設定的使用者只收 App 內摘要，要在通知設定頁自行勾選「信箱」。通知設定 API 回傳的預設值與前端設定頁都改為這個預設。
- **每週摘要信的每日寄送上限**：24 小時內最多寄 70 封每週摘要信，保留 30 封給驗證信、驗證碼信與帳號安全信。超過上限的人這週只收 App 內摘要；同一批次依最近登入時間，最近登入的先寄。
- 每週摘要信附一鍵退訂連結：一次性 token，資料庫只存雜湊值；新增免登入的 `POST /api/v1/unsubscribe` 與 `/unsubscribe` 頁面（處理中、已退訂、連結失效）。退訂後每週摘要的信箱管道關閉。
- 信件範本 WeeklySummaryEmail 用 React Email，沿用 #185 的共用外框 `EmailLayout`，排版照設計稿 27-04d。

## Non-Goals

見 design.md 的 Goals / Non-Goals。

## Capabilities

### New Capabilities

- `personal-record-notification`: 破個人紀錄時建立 App 內通知並連到紀錄詳情。
- `notification-email-delivery`: 每週摘要信的寄件佇列、重試、信箱未驗證不寄。
- `weekly-summary`: 每週摘要的排程、內容、預設管道與每日寄送上限。
- `email-unsubscribe`: 每週摘要信的一次性退訂連結、免登入 API 與退訂結果頁。

### Modified Capabilities

(none)

## Impact

- Affected code: supabase/functions/_shared/createActivity.ts、supabase/functions/_shared/notify.ts、supabase/functions/_shared/ 新增寄件佇列與每週摘要模組、supabase/functions/_shared/email/（WeeklySummaryEmail）、supabase/functions/api/deps.ts、supabase/functions/api/services/account.ts（通知設定預設值）、supabase/functions/api/routes/ 新增退訂與排程入口、supabase/migrations/（佇列欄位、退訂 token 資料表、pg_cron 與 pg_net 排程）、supabase/README.md、src/types/api/、src/features/notify/（NotificationSettingsPage 的預設值、UnsubscribeResultPage）、src/app/router.tsx、src/locales/zh-TW.ts
- 外部服務：Resend（沿用 #111 的 `RESEND_API_KEY`、#185 的寄件模組與 `APP_URL`），額度與 Supabase Auth 驗證信共用（免費方案每天 100 封，數字取自 #40 留言）。
- 跨模組影響：
  - 會員：無（帳號安全信由 #185 處理）。
  - 運動紀錄：新增紀錄的回應不變，只多建立通知。
  - 紀錄查閱：個人紀錄通知連到 `/history/:activityId`；每週摘要使用趨勢的持續運動週數算法（FR-TRD-06），連到 `/trends`。
  - 紀錄編修：無。
  - 通知：沿用 #37 的 `createNotification`；通知設定頁的每週摘要「信箱」預設改為不勾選。
  - 徽章：無。

## Open questions

- 已存過通知設定的使用者：#37 上線後存過設定的人，`weekly_summary` 可能已存成含信箱。本 change 不改已存的設定（視為使用者的選擇），只改沒存過時的預設；若要一併改成關閉，需要另外決定。
- 保留量 30 封與上限 70 封是依 Supabase Auth 寄信上限每小時 30 封估的，未依實際用量量測；上線後以「因上限沒寄出的摘要信數」判斷是否升級 Resend。
