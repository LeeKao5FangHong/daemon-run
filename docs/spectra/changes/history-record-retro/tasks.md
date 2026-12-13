## 1. 已完成的功能（commit 2cc5b75，事後補記）

- [x] 1.1 Record form collects a record：以 CreateRecordPage.test.tsx 驗證。完成後的行為：表單可輸入標題、類型、時間、距離與選填欄位，必填沒填齊時不能建立
- [x] 1.2 Date and time picker never exceeds now：以 CreateRecordPage.test.tsx 驗證。完成後的行為：日期時間在下方面板選擇，按確定才套用，最晚只能選到現在
- [x] 1.3 Saving is confirmed first：以 CreateRecordPage.test.tsx、EditRecordForm.test.tsx 驗證。完成後的行為：建立或儲存前先跳出確認視窗，編輯時可復原成原本內容
- [x] 1.4 Edit form protects fields（AC-EDIT-02、03）：以 EditRecordForm.test.tsx 驗證。完成後的行為：非手動紀錄的時間與距離唯讀，手動紀錄未滿十分鐘不能儲存
- [x] 1.5 Search records by keyword or tag：以 HistoryPage.test.tsx、api.sample.test.ts 驗證。完成後的行為：可用關鍵字或標籤搜尋紀錄，輸入時列出標籤並記住最近搜尋
- [x] 1.6 Filter panel applies on confirm：以 HistoryPage.test.tsx 驗證。完成後的行為：篩選面板可依類型、標籤、心情、距離與日期篩選，按套用後才生效
- [x] 1.7 Detail page can delete and edit、Detail data can be copied and shared：以 ActivityDetailPage.test.tsx 驗證。完成後的行為：詳情頁可刪除、編輯、複製數據、分享連結與下載列印
- [x] 1.8 Records with a track show a route map：以 RouteMap.test.tsx、ActivityDetailPage.test.tsx 驗證。完成後的行為：有軌跡的紀錄顯示路線地圖，手動紀錄不顯示，圖磚失敗時顯示載入失敗
- [x] 1.9 Record pages adapt to screen size：以 HistoryShell.test.tsx、HeaderScenery.test.tsx 驗證。完成後的行為：手機版整頁顯示、桌機版用置中視窗蓋在列表上，共用頁首與返回鍵
