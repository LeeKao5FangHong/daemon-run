## 1. 後端

- [x] 1.1 （Requirement: 90 day retention）通知列表、未讀數與全部已讀只含 90 天內且已到排定時間的通知；supabase/tests/profileAndNotifications.test.ts 新增名稱帶 AC-NOTI-08 的測試並以 npm run test:db 通過
- [ ] 1.2 新增 migration：pg_cron 每日刪除超過 90 天的通知（NFR-NOTI-05）；經使用者同意後套用到驗證用專案，以 npm run test:db -- --mode verify 通過 [after: 1.1]
- [x] 1.3 （Requirement: Shared notification creation）建立通知的共用函式依類型設定決定是否建立與管道、同類型 24 小時最多一則（帳號安全除外）；測試帶 AC-NOTI-04、AC-NOTI-01
- [x] 1.4 （Requirement: Quiet hours delay）weekly_summary 落在使用者時區的勿擾時段時，排定時間延到時段結束（含跨午夜）；單元測試帶 AC-NOTI-07，npm run test 通過 [after: 1.3]

## 2. 前端

- [x] 2.1 （Requirement: Notification center and unread count）鈴鐺顯示未讀數，進入頁面、切回分頁與每 60 秒更新；notifyApi、useUnreadCount 與 AppLayout 接好，元件測試帶 AC-NOTI-01
- [x] 2.2 （Requirement: Mark as read）通知中心照設計稿 27-02a/b、27-D02a/b 列出通知；點擊標為已讀並前往 link，全部標為已讀後鈴鐺歸零並顯示提示；測試帶 AC-NOTI-02、AC-NOTI-03 [after: 2.1]
- [x] 2.3 通知中心的空資料、載入中、錯誤與重試狀態照 27-02c/d/e（NFR-COM-08）；元件測試驗證三種狀態 [after: 2.2]
- [x] 2.4 （Requirement: Notification settings）通知設定頁可開關個人紀錄、徽章、每週摘要（含 App 內、信箱管道），帳號安全固定開啟不可操作，儲存失敗顯示提示並還原；測試帶 AC-NOTI-05、AC-NOTI-04 [after: 2.1]
- [x] 2.5 勿擾時段可用整點下拉選單修改並儲存，預設值來自 API；元件測試驗證送出的 quietStart、quietEnd [after: 2.4]

## 3. 收尾

- [ ] 3.1 NFR-COM-05、06、10、11 檢查：360 px 與桌機版面、鍵盤可操作、時間依時區顯示、文字都在 locales；npm run lint、npm run format:check、npm run typecheck、npm run test 通過 [after: 1.4, 2.3, 2.5]
