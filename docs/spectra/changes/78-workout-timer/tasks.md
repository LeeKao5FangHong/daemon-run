## 1. 開工前

- [ ] 1.1 確認 #80 的規格 PR 已合併到 `dev`，分支已整理到最新 `dev`，並把新的 FR／AC 編號回填到本 change。驗證：`git log origin/dev -- docs/specs/02-activity` 看得到該 PR，`spectra analyze 78-workout-timer` 沒有 Critical

## 2. 選擇運動與計時

- [x] 2.1 計時邏輯 `useRecordTimer`（計時狀態由時間戳記推算），滿足 Timing with pause and resume。驗證：假時鐘測試含一次與兩次暫停、10:00–10:10 範例得到 07:00、背景分頁跳秒仍正確 [after: 1.1]
- [x] 2.2 時段判斷函式與黃昏、夜晚漸層（背景時段依瀏覽器時間），滿足 Time-of-day background。驗證：六個邊界時間的單元測試 [after: 1.1]
- [x] 2.3 `ActivitySelectPage` 與路由（元件與路由命名），滿足 Activity selection。驗證：三種類型各能進入計時頁、未知類型回到選擇頁、可用鍵盤操作 [after: 1.1]
- [x] 2.4 `LiveRecordPage`、`RecordControls`、`LiveStatsPanel`，滿足 No fabricated live data 與 Accessible and mobile friendly timer。依 Penpot B 區 74–76。驗證：元件測試檢查狀態文字、三個「—」、沒有熱量；暫停後出現「繼續」 [after: 2.1, 2.2, 2.3]

- [x] 2.5 離開提示（離開計時頁前提示），滿足 Warning before leaving a running session。驗證：測試取消返回後仍在計時頁且時間繼續、確認後離開、`beforeunload` 事件的預設行為被阻止、離開計時頁後不再提示；實機確認手機瀏覽器重新整理的行為 [after: 2.4]

## 3. 帶入手動輸入

- [x] 3.1 手動建立未滿 10 分鐘不能儲存（建立時的最短時長檢查），滿足 Minimum duration on manual creation。驗證：`AC-REC-02` 測試（8 分鐘顯示訊息且不能儲存、10 分鐘可以），既有編輯測試通過 [after: 1.1]
- [x] 3.2 「完成」帶入表單（帶入手動輸入頁），滿足 Finish hands off to manual entry。驗證：測試預填值（10:00、25 分鐘 → 結束 10:25）、沒有 state 時維持原預設、儲存後到 `/history`、返回不會重新開始計時、按「完成」不跳離開提示 [after: 2.5, 3.1]

## 4. 驗收

- [x] 4.1 NFR-COM-05、NFR-COM-06 實際檢查：360 px 與桌機寬度、鍵盤走完選擇到儲存、焦點可見。驗證：瀏覽器截圖三種時段背景 [after: 3.2]
- [x] 4.2 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run build`、`npm run test` 全數通過。驗證：貼出各指令結果 [after: 4.1]

## 5. 使用者追加的流程與畫面（取代 3.2 的「帶入表單」）

- [x] 5.1 開始前的定位示意、取消提示框、準備畫面與倒數，滿足 Mock location screens before start。驗證：`LiveRecordPage.test.tsx` 的定位、取消、倒數測試 [after: 3.2]
- [x] 5.2 結束提示框與結算頁（含示意獎勵、徽章、獲得動畫），滿足 End flow and result screen 與 Warning before leaving a running session。驗證：`LiveRecordPage.test.tsx`、`EarnedBadges.test.tsx`、`BadgeEarnedOverlay.test.tsx` [after: 5.1]
- [x] 5.3 同分支畫面調整（選單、首頁、背景、圖示、素材）。驗證：`npm run test`、`npm run build` 通過，手機與桌機寬度截圖檢查 [after: 5.2]

## 6. 不使用 GPS 的結算

- [x] 6.1 結算先到建立紀錄頁，建立後接結算頁並顯示該筆紀錄，滿足 settle without GPS。驗證：`LiveRecordPage.test.tsx`、`CreateRecordPage.test.tsx` [after: 5.2]
- [x] 6.2 開發環境的「＋10 分鐘」測試鈕與新徽章陰影。驗證：`LiveRecordPage.test.tsx`；正式建置不含測試鈕 [after: 6.1]

## 7. 使用者追加的列表頁頁首調整

- [x] 7.1 電腦版大標題（運動紀錄列表、最近刪除、徽章、通知）放在頭像右側，間距與返回鈕到頭像相同。驗證：1280×800 瀏覽器量測間距 12 px [after: 6.2]
- [x] 7.2 徽章列表頁首收合：收集進度跟著捲動往上收，圓圈看不見後標題右側顯示「進度 N%」；標題列、搜尋列與分類按鈕上滑動不捲頁面。驗證：`BadgeListPage.test.tsx` 與瀏覽器截圖 [after: 7.1]
- [x] 7.3 有天空背景的畫面在整頁或頁首彈跳時露出天空藍，不露出米白底。驗證：瀏覽器模擬下拉截圖；真實觸控手勢尚未在實機確認 [after: 7.2]

## 8. 使用者追加的定位流程

- [x] 8.1 `/workout/gps`：定位權限、無法使用 GPS、搜尋（不自動跳轉）、訊號穩定、精度不足與三個開發用測試鈕，首頁與選擇運動接上新流程。驗證：`GpsGatePage.test.tsx`、`HomePage.test.tsx` 與瀏覽器截圖 [after: 7.3]
- [x] 8.2 只計時時隱藏數據區，GPS 模式不顯示「—」。驗證：`LiveRecordPage.test.tsx` [after: 8.1]
- [x] 8.3 放棄任何長度的紀錄都直接回首頁；紀錄中螢幕常亮。驗證：`LiveRecordPage.test.tsx`、`useWakeLock.test.ts` [after: 8.2]
