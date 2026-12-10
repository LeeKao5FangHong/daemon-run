涵蓋規格：`docs/specs/05-notification/notification.md` 的 FR-NOTI-01..05、07，AC-NOTI-01..05、07、08，NFR-NOTI-02、05；`docs/specs/shared/nfr-common.md` 的 NFR-COM-02、05、06、08、10、11。Issue #37。

## Why

後端已有通知列表、已讀與通知設定的 API，但前端沒有任何畫面，其他功能（#35、#38、#40）也沒有建立通知的共用方法。

## What Changes

- 通知中心頁：新到舊、未讀標記、點擊標為已讀並前往、全部標為已讀、空資料／載入中／錯誤狀態。
- 導覽列鈴鐺接上未讀數。
- 通知設定頁：各類型開關與管道、帳號安全固定開啟、勿擾時段。
- 後端：通知列表與未讀數排除超過 90 天及尚未到排定時間的通知；每日清除超過 90 天的通知。
- 後端：建立通知的共用函式（套用使用者設定、24 小時頻率上限、每週摘要的勿擾延後）。

## Non-Goals

見 design.md 的 Goals / Non-Goals。

## Capabilities

### New Capabilities

- `notification-center`: 通知中心、鈴鐺未讀數與通知設定畫面，以及 90 天保留。
- `notification-creation`: 建立通知的共用函式。

### Modified Capabilities

(none)

## Impact

- Affected code: src/features/notify/、src/app/router.tsx、src/app/AppLayout.tsx、src/locales/zh-TW.ts、supabase/functions/api/services/notifications.ts、supabase/functions/_shared/、supabase/migrations/
- 跨模組：紀錄查閱（#35 呼叫共用函式，通知連到紀錄詳情）、徽章（#38 呼叫共用函式）。會員：登入保護屬 #28。運動紀錄、紀錄編修：無。

## Open questions

- 24 小時同類型一則的上限，照規格也套用在個人紀錄與徽章；同一天第二枚徽章不會有通知。需要放寬時先改規格。
