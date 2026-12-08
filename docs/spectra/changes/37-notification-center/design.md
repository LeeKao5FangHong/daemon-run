## Context

`/api/v1/notifications`（列表、未讀數、單則與全部已讀）與 `/api/v1/me/notification-prefs` 已存在。AppShell 已有 NotificationLink 與 unreadCount 屬性。設計稿為 Penpot 頁面「#27 通知」（手機 27-02x、27-03x，桌機 27-D02x、27-D03x）。

## Goals / Non-Goals

**Goals:** #37 列出的畫面與共用函式。

**Non-Goals:**

- 寄信、每週摘要排程、退訂頁（#40）。AC-NOTI-04、07 在這裡只驗證到「管道與排定時間正確」。
- 「信箱未驗證」畫面（27-03c）：使用者決定先不做，新規格要求註冊時先驗證信箱。
- 運動提醒、本週目標、循序漸進、閒置詢問（FR-NOTI-08、09，後續）；設定頁不顯示這些類型。
- 登入保護（#28）。

## Decisions

- 分層：頁面 → useNotifications / useUnreadCount → notifyApi（api.ts）→ api.http.ts → apiClient。型別用 src/types/api 既有 schema。
- 元件名稱照規格元件表：NotificationCenterPage、NotificationList、NotificationItem、MarkAllReadButton、NotificationSettingsPage、NotificationTypeRow、QuietHoursPicker。鈴鐺沿用既有的 NotificationLink，不另做 NotificationBell。
- 路由：/notifications、/notifications/settings。
- 未讀數用 TanStack Query 的 refetchInterval 60 秒與預設的切回分頁重取（NFR-NOTI-02）。
- 清單分組「今天／本週／更早」照設計稿，依使用者瀏覽器時區（個人資料時區等 #30 提供讀取方式後再換）。
- 勿擾時段只延後 weekly_summary（使用者決定）；個人紀錄與徽章立即可見。
- 勿擾時段選擇用兩個整點下拉選單（沿用 SelectField），不做滾輪。
- 90 天：查詢時過濾（畫面立即正確），另加 pg_cron 每日刪除。
- 共用函式放 supabase/functions/_shared/notify.ts，以 service role client 寫入；排定時間的計算寫成純函式方便測試。沒有任何設定列時用規格預設值（開啟、勿擾 22:00–08:00）。

## Risks / Trade-offs

- 沒有 #28 就無法在瀏覽器登入實測 → 以元件測試 mock notifyApi 驗證，#28 合併後再實機走一次。
- migration 要先在驗證用專案套用，需要有人執行 npx supabase login → 套用前向使用者確認。
- 通知連到的紀錄詳情頁屬 #34，合併前點擊會到不存在的頁面。
