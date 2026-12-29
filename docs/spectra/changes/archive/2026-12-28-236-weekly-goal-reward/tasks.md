## 1. 後端：新增紀錄時發每週目標獎勵

- [x] 1.1 新增紀錄讓那一週達成每週目標時，後端發 10 個荷包蛋，既有的每日獎勵照 AC 的共同前提不受影響（spec「New activities earn a weekly goal reward once per week」「New activities earn daily exercise and goal coins」；AC-COIN-50、51、52，既有的 AC-COIN-01..05、07..10、38、39）。
  - 新 migration 照 design 的「coin_grants 的類型檢查加上 weekly_goal」「那一週的每週目標用 internal.coin_weekly_goal」「每週目標獎勵在 grant_activity_coins 裡判斷」「有運動的天數沿用「新增時在 7 天內」的計入條件」：
    - `coin_grants.type` 允許 `weekly_goal`。
    - `grant_activity_coins` 在運動獎勵、目標獎勵之後判斷：達成而且那一週還沒發過時，寫入 `local_date` 為週一的發放紀錄、加餘額、寫流水（reason `earn`），回傳的 `coins.items` 最後多一項 `{ type: 'weekly_goal', amount: 10 }`。
    - `grant_activity_coins` 的簽名與權限不變；`internal.coin_weekly_goal` 只給 service_role 執行。
  - 同一個任務照 design「測試以台北的今天推算那一週」更新 `supabase/tests/coins.test.ts`，讓測試在這個階段結束時就全數通過：
    - 既有測試照 AC 的共同前提，事先為本週與上週插入每週目標獎勵的發放紀錄（spec「New activities earn daily exercise and goal coins」的情境，AC-COIN-01..05、07..10、38、39）。
    - 列出發放紀錄的兩個測試（`GET /wallet/grants`、同時新增），比較時排除事先插入的紀錄。數全部發放紀錄的 FR-COIN-04「明天的紀錄」改用不事先插入的帳號。
    - 新增 AC-COIN-50、51、52 的測試。
  - 驗證：先問使用者，再用 `npx supabase db push --remote --yes` 推到驗證用專案；`npm run test:db -- --mode verify coins` 全數通過（需要使用者自己放的 `.env.verify.local`）。
- [x] 1.2 補上每週目標獎勵其餘的 AC 測試，證明 design 的「只在新增紀錄時判斷，之後不收回」與「同時新增靠錢包鎖與唯一鍵」（spec「New activities earn a weekly goal reward once per week」；AC-COIN-53..57）。 [after: 1.1]
  - AC-COIN-53：本週改了每週目標，仍以原本的目標判斷；新的變更從下週一生效。
  - AC-COIN-54：刪除紀錄不收回獎勵，再新增也不會重發。
  - AC-COIN-55：補登 7 天內的上週紀錄，發上週的獎勵。
  - AC-COIN-56：超過 7 天才補登的紀錄不計入天數。
  - AC-COIN-57：同時送出兩筆紀錄，只發一次。
  - 日期照 design「測試以台北的今天推算那一週」：本週的天數不夠時改用上週；AC-COIN-55、56 在台北時間週日用 `it.skipIf` 跳過，並寫明原因。
  - 驗證：`npm run test:db -- --mode verify coins` 通過，測試名稱帶 AC 編號。

## 2. API 型別與結果畫面

- [x] 2.1 API 與前端型別接受 `weekly_goal`，結果畫面列出「每週目標獎勵」（design「API 只新增 weekly_goal 這個值」；AC-COIN-52）。
  - `coinGrantItemSchema` 的 `type` 多 `weekly_goal`，說明改成三種獎勵（FR-COIN-01、02、28）。
  - `GET /wallet/grants` 的 Swagger 說明與 `listCoinGrants` 的註解，補上「每週目標獎勵列在那一週的週一」。
  - 前端 `CoinGrant` 型別加上 `weekly_goal`；`zhTW.workout.coins.reasons` 加上 `weekly_goal: '每週目標獎勵'`。
  - 驗證：
    - 結算頁新增一個 AC-COIN-52 的測試：回應有運動獎勵 10、目標獎勵 5、每週目標獎勵 10 時，依序列出三種原因，總數 25。
    - `api.http.test.ts` 的 `getCoinGrants` 測試回傳含 `weekly_goal` 的資料時也能解析。
    - `npm run test` 通過，包含 `openapi.test.ts`。

## 3. 首頁本週卡片

- [x] 3.1 首頁本週卡片依發放紀錄標「已領取」（design「首頁本週卡片用 useWeeklyGoalRewarded 判斷「已領取」」；規格沒有這個標示的 AC，見 proposal 的 Open questions）。 [after: 2.1]
  - 新增 `useWeeklyGoalRewarded(weekStart, isEnabled)`，從 `src/features/character/index.ts` 匯出。
  - 本週達成每週目標時，查這週週一的發放紀錄；有 `weekly_goal` 才在標題旁標「已領取」，樣式與位置同每日卡片。「已完成」與「N / M 天」照舊。
  - 「規格沒有每週獎勵，所以本週卡片不標「已領取」」的註解，改成說明這是規格沒有的暫定標示。
  - 驗證：`HomePage.test.tsx` 用 `vi.spyOn(shopApi, 'getCoinGrants')` 測下列情況並通過：
    - 有這週的每週目標獎勵時標示。
    - 達成每週目標，但沒有發放紀錄（例如上線前的紀錄）時不標示。
    - 沒達成時不查這週的發放紀錄，也不標示。
    - 查詢失敗時不標示，也不顯示錯誤（NFR-COM-08）。
    - 原本「本週達標也不標示「已領取」」的測試改寫成上面的測試。
- [x] 3.2 拿掉 #158 的暫定每週獎勵：首頁不再自己發每週獎勵，也不再跳出「本週達標！獲得 N 荷包蛋」（design「拿掉 #158 的暫定每週獎勵」）。 [after: 3.1]
  - 刪除：
    - `shopApi.claimWeeklyReward`（`api.ts` 介面、`api.http.ts`、`api.sample.ts`）
    - `useWeeklyReward` 和它的匯出
    - `WEEKLY_REWARD_COINS`
    - `zhTW.shop.weeklyReward`
  - 刪除只驗證暫定獎勵的測試：
    - `HomePage.test.tsx` 的「本週達成每週目標時發荷包蛋，同一週只發一次」「本週還沒達成每週目標時不發獎勵」
    - `api.http.test.ts` 的「每週達標獎勵沒有後端，不發放」
  - 每日的暫定獎勵視窗（`DailyRewardDialog`、`claimDailyReward`）不動。
  - 驗證：
    - `npm run typecheck` 與 `npm run test` 通過。
    - 在 `src` 搜尋 `claimWeeklyReward`、`useWeeklyReward`、`WEEKLY_REWARD_COINS`、`weeklyReward`、「規格沒有每週獎勵」，都沒有結果。

## 4. 檢查與收尾

- [x] 4.1 NFR-COM 檢查項，逐項確認並寫在 PR 說明。 [after: 1.2, 2.1, 3.2]
  - NFR-COM-02：`GET /wallet/grants` 只列本人的發放紀錄；既有測試「只列那一天、只看得到自己的」仍通過。
  - NFR-COM-06：本週卡片的「已領取」是文字，不只靠顏色。
  - NFR-COM-08：發放紀錄查詢失敗時，本週卡片不標「已領取」也不顯示錯誤，和每日卡片一致（3.1 的測試）。
  - NFR-COM-10：「本週」是週一到週日；首頁查詢用的週一和後端 `local_date` 的週一用同一個時區規則（沿用每日卡片的做法）。
- [x] 4.2 完成前的檢查全數通過。 [after: 4.1]
  - `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test`。
  - 驗證用專案上的 `npm run test:db -- --mode verify`（全部檔案）。要在台北時間週一到週六跑，才會包含 AC-COIN-55、56。
- [x] 4.3 PR 說明寫明部署注意事項（design 的 Risks / Trade-offs 與 Migration Plan），內容經使用者看過再送出。 [after: 4.2]
  - 合併後 Deploy dev 會自動推 migration。舊版前端解析不了 `weekly_goal`，所以組員要把本機分支更新到最新的 dev。
  - 週日跑 `test:db` 時，AC-COIN-55、56 會跳過。
  - home.md 沒有「已領取」，待站立會議決定。
