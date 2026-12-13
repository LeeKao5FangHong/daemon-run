## 1. 階段一：徽章列表與說明卡（範例資料，不依賴 #29、#31、#37）

- [x] 1.1 徽章型別與資料介面（設計：前端分層與命名；暫定徽章清單只放在範例資料）：新增 `Badge`（含 `target`、`unit`）與 `BadgeApi.getBadges({ q })`，由範例資料實作，範例檔頂端標明「暫定清單，MVP 清單決定後替換」，門檻為暫定值，不寫入 `supabase/seed.sql`。驗證：`npm run typecheck` 通過；範例資料的測試確認依名稱搜尋只回傳名稱含關鍵字的徽章（AC-BADGE-06）
- [x] 1.2 `useBadges` Hook 與載入、空、錯誤狀態：載入超過 300 ms 顯示載入中，失敗顯示一般用語與重試、不顯示錯誤碼，沒有徽章顯示空狀態（NFR-COM-08）。驗證：Hook 與狀態的測試通過 [after: 1.1]
- [x] 1.3 列表元件（需求：Badge list groups badges and separates earned from unearned）：`BadgeListPage`、`BadgeCategoryTabs`、`BadgeGrid`／`BadgeCard`，依類型分組、已取得與未取得分開，圖示延遲載入並在找不到時顯示 `badge-unknown.svg`（FR-BADGE-01、NFR-BADGE-03）。驗證：元件測試確認 1 個已取得、2 個未取得的徽章分組與標示正確 [after: 1.2]
- [x] 1.4 搜尋（需求：Badge search filters by name）：`BadgeSearchInput` 依名稱即時篩選、顯示符合數量、無結果時顯示空結果訊息且輸入可再編輯（FR-BADGE-02）。驗證：測試名稱以 `AC-BADGE-06` 開頭，搜尋「跑步」只顯示名稱含「跑步」的徽章 [after: 1.3]
- [x] 1.5 說明卡（需求：Badge detail card shows condition, progress and earned time）：`BadgeDetailModal` 與共用的 `BadgeProgressBar`（放 `src/components/`），顯示介紹、取得條件、「目前 / 目標 單位」，已取得者顯示獲得時間，未取得者為鎖定樣式；可用鍵盤開關、焦點可見（FR-BADGE-03、NFR-COM-06）。驗證：測試名稱以 `AC-BADGE-04` 開頭，累計 98 公里時顯示「98 / 100 公里」 [after: 1.3]
- [x] 1.6 路由與文字：`/badges` 由暫時頁面改為 `BadgeListPage`；新增的文字放進 `src/locales/zh-TW.ts`（NFR-COM-11）。驗證：路由測試確認首頁入口導向 `/badges` 並顯示列表 [after: 1.4, 1.5]
- [x] 1.7 階段一驗收：`npm run lint`、`format:check`、`typecheck`、`build`、`test` 全數通過；在 360 px 與桌機寬度手動看過列表、搜尋與說明卡，無水平捲軸（NFR-COM-05）。驗證：貼出各指令結果與手動檢查紀錄 [after: 1.6]

## 2. 階段二：取得規則與後端（Blocked by #29，且 MVP 徽章清單已決定）

- [ ] 2.1 `evaluateBadges` 次數累積規則（需求：Badges are evaluated after every record change；設計：判斷放在既有的 `evaluateBadges`）：依 `badges.rule` 的 `metric`、`threshold`、`activityType` 計算，只算未隱藏、未刪除的紀錄，更新 `user_badges.progress`，首次達標寫入 `granted_at` 並新增 `badge_grant_logs`（FR-BADGE-04、06）。驗證：後端測試名稱以 `AC-BADGE-01`、`AC-BADGE-05` 開頭，98 km 再加 3 km 會發放、隱藏 5 km 後進度為 93 / 100 km
- [ ] 2.2 不重複發放與連續達成（需求：A badge is never granted twice）：同一徽章對同一使用者只發放一次（`user_badges` 複合主鍵），連續達成依 `active_weeks` 判斷，單位以團隊決定為準（FR-BADGE-04、NFR-BADGE-02）。驗證：測試名稱以 `AC-BADGE-03` 開頭，已取得後再新增一筆不產生新發放 [after: 2.1]
- [ ] 2.3 判斷時效與交易：判斷與寫入在同一交易內，失敗一併還原；紀錄計算完成後 2 秒內完成（NFR-BADGE-01）。驗證：測試確認失敗時 `user_badges` 與 `badge_grant_logs` 沒有半套資料，並量測判斷時間 [after: 2.1]
- [ ] 2.4 徽章列表回應新增 `target` 與 `unit`，進度由真正的規則提供（需求：The badge list endpoint returns active badges with the user's earned time，`api-endpoints` MODIFIED）。驗證：端點測試確認 98 km 的距離徽章回傳 progress 98、target 100、unit `km` [after: 2.1]

## 3. 階段二：獲得動畫、通知與串接（Blocked by #31、#26、#37）

- [ ] 3.1 `BadgeEarnedOverlay`（需求：Earned badges are announced on the result screen and by notification）：結果畫面收到新徽章陣列後依序顯示，提供前往 `/badges` 的連結；系統開啟減少動態時改為淡入（FR-BADGE-05、NFR-COM-07）。驗證：測試名稱以 `AC-BADGE-02`、`AC-BADGE-07` 開頭，兩個徽章依序顯示、減少動態時不播放動畫 [after: 2.2]
- [ ] 3.2 獲得通知：每個新徽章呼叫 #37 的共用函式發送一則 `badge_earned` 通知；已取得的徽章不再發送。驗證：測試確認新發放時產生 1 則通知、重複不產生 [after: 2.2]
- [ ] 3.3 前端改接後端：新增 `BadgeApi` 的 HTTP 版（用 `lib/apiClient.ts`），保留範例版給測試。驗證：以 mock 的 `apiClient` 測試請求與欄位對應，並用後端的回應 schema 驗證 [after: 2.4]
- [ ] 3.4 階段二驗收：`npm run lint`、`format:check`、`typecheck`、`build`、`test` 與資料庫測試全數通過，AC-BADGE-01 到 07 各有一條測試對應。驗證：貼出各指令結果 [after: 3.1, 3.2, 3.3]
