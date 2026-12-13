## 1. 資料介面

- [x] 1.1 沿用 ActivityApi 擴充：詳情帶 version 與 edits，儲存與隱藏檢查版本，Edit history 逐筆寫入，隱藏中不重算、唯讀欄位拒絕（AC-EDIT-01、08、09）；以 api.sample 測試驗證
- [x] 1.2 [after: 1.1] Recently deleted and restore 與 Delete tags 的資料行為：30 天界線、剩餘天數、還原回原位、刪標籤保留紀錄（AC-EDIT-06、07、10）；以 api.sample 測試驗證

## 2. 畫面

- [x] 2.1 [after: 1.1] Edit activity fields：爬升欄位、唯讀說明、未滿 10 分鐘擋下、儲存後列表與詳情更新（AC-EDIT-01..04）；以表單元件測試驗證
- [x] 2.2 [after: 2.1] Edit title, mood and tags：標題必填與「預設標題」placeholder、改類型不改標題（AC-EDIT-09、11、12）；以表單元件測試與時段界線測試驗證
- [x] 2.3 [after: 1.2, 2.2] Delete tags：TagDeleteDialog 說明會從所有紀錄移除（AC-EDIT-10）；以元件測試驗證
- [x] 2.4 [after: 2.3] Version conflict：衝突時顯示「紀錄已被更新，請重新載入」並可重新載入（AC-EDIT-08）；以元件測試驗證
- [x] 2.5 [after: 1.1] Hide and unhide 與 EditHistorySheet：詳情頁按鈕、「已編輯」標示、選單「編修紀錄」開啟面板顯示改前改後與時間（AC-EDIT-05、AC-DTL-03）；以詳情頁測試驗證
- [x] 2.6 [after: 1.2, 2.5] 最近刪除沿用運動紀錄列表：`/history/deleted` 頁用列表版面，沒有「建立」，選取後是「還原」，顯示剩餘天數，入口在側邊選單，空白、載入與錯誤狀態（AC-EDIT-06、07）；以 HistoryPage.deleted.test.tsx 驗證

- [x] 2.7 Mobile history header offers notifications and the menu（手機版列表頁首的通知與選單，NFR-COM-05、06）：列表、最近刪除與詳情頁（手機版）都有按鈕，建立頁不加；以 AppShell 與列表頁測試驗證

- [x] 2.8 版面調整：各頁鈴鐺與選單位置比照首頁、紀錄頁首下移、「顯示已隱藏」靠右；以瀏覽器手機與桌機尺寸實看確認

- [x] 2.9 [after: 2.6] 最近刪除細節：每筆「N 天後自動刪除」深紅字（最多 30）、「刪除」「還原」按鈕顯示 (數量)、電腦版「最近刪除」按鈕、電腦版返回回運動紀錄、Record list date sections 日期分區（AC-EDIT-06、AC-HIST-12）；以 HistoryPage.deleted.test.tsx 與瀏覽器實看驗證
- [x] 2.10 選單圖示與其他：漢堡選單各項加圖示（新增 HomeIcon，Penpot 已同步，雲端待上傳；個人資料與設定用首頁的齒輪 SettingsIcon）、元件展示排最後、提示條 5 秒、首頁手機版地板花叢等比放大；以 AppShell、Icon、States 測試與瀏覽器確認

## 3. 檢查

- [x] 3.1 [after: 2.4, 2.6, 2.7] NFR-COM-05、06、08、10、11：手機版面、鍵盤可操作與標籤、載入與錯誤提示、時間單位顯示、繁體中文；以瀏覽器手機與桌機尺寸實看確認
- [x] 3.2 [after: 3.1] 驗收：npm run test、npm run lint、npm run format:check、npm run typecheck、npm run build 全部通過
