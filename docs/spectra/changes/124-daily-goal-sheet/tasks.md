<!-- 這些任務已在 PR #126（分支 feat/124-daily-goal-section，提交 e9c484d、7081766）完成，補回文件；規格編號尚未建立，AC 欄一律「暫定」。 -->

## 1. 設定目標區塊與調整面板

- [x] 1.1 （Set the daily exercise goal in settings (provisional)）設定視窗與設定頁有「設定目標」區塊，欄位鎖住並顯示目前目標或「未設定」；驗證：`GoalSettings.test.tsx` 的「欄位平時鎖住」與「未設定時顯示未設定」（暫定）
- [x] 1.2 （Set the daily exercise goal in settings (provisional)）調整面板從下方升起（設計決定：調整畫面用 BottomSheet，不用置中視窗；設計決定：設計稿沒有的「取消目標」保留為文字連結），照 70_Daily_Goal：大數字、±5 圓鈕、15／30／45／60 分快選、取消目標、儲存目標；驗證：`DailyGoalInput.test.tsx` 的步進、上下限、快選與取消目標測試（暫定）
- [x] 1.3 （Set the daily exercise goal in settings (provisional)）儲存送出 `dailyGoalMinutes`，失敗顯示「儲存失敗，請稍後再試」並保留輸入；驗證：`GoalSettings.test.tsx` 的 30→45、取消目標與儲存失敗測試（暫定）

## 2. 首頁今日運動目標 [after: 1.3]

- [x] 2.1 （Home daily goal card follows the goal (provisional)）首頁今日目標跟著設定分鐘數，達成時顯示「已達成」且百分比最多 100%；驗證：`HomePage.test.tsx` 的「今日 21 / 30 分鐘與 70%」「設定裡有每日運動分鐘數」「達成後…已達成」（暫定）
- [x] 2.2 （Home daily goal card follows the goal (provisional)）未設定且個人資料已載入時，標題「今日運動時數」，只顯示靠右放大的時數，沒有目標、百分比與進度條，卡片與有目標時同高；驗證：`HomePage.test.tsx` 的「沒設定每日目標時…」；同高由 `min-h` 容器保證，需人工在瀏覽器兩種狀態各看一次（暫定）
- [x] 2.3 （Open the goal section from the home page (provisional)）卡片整張可點（設計決定：首頁卡片整張可點，用蓋在上面的按鈕）：電腦版開設定視窗並展開「設定目標」，較窄時進 `/profile?section=goal`；驗證：`HomePage.test.tsx` 的兩個「按今日運動目標…」測試（暫定）
- [x] 2.4 （Open the goal section from the home page (provisional)）設定頁、設定視窗與版面認 `goal` 區塊；驗證：同上測試與瀏覽器實測 300 px、1280 px 兩種寬度

## 3. 設定視窗

- [x] 3.1 （Close the settings dialog from the backdrop (provisional)）點設定視窗外的空白處關閉，視窗裡再開的面板只關面板；驗證：`HomePage.test.tsx` 的「設定視窗點外面的空白處會關閉」，並用瀏覽器實測巢狀情境（暫定）

## 4. 收尾檢查

- [x] 4.1 `npm run lint`、`npm run format:check`（預覽補丁檔除外）、`npm run typecheck` 通過；相關測試通過
- [x] 4.2 NFR-COM-11：新增文字都在 `src/locales/zh-TW.ts`；NFR-COM-08：儲存中停用按鈕避免重複送出
- [ ] 4.3 另開 docs PR：在 `docs/specs/01-member/profile.md` 補每日運動目標的 FR / AC，並同步設定頁區塊數與首頁顯示（不在本 change 範圍）
