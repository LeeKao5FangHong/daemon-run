## 1. 資料庫

- [x] 1.1 migration `20261223030000_create_character_system.sql`：目錄、擁有、造型、餘額、流水、發放紀錄的資料表與 RLS；種入 coins.md 道具表的 15 件配件與 6 種顏色（含 #189 補上的五花瓣與四種特殊顏色）。驗證：在暫時資料庫套用成功（本機 Docker 沒有這個專案的完整 migration，test:db 在 4.x 再跑）；authenticated 只讀得到自己的資料（NFR-COM-02）
- [x] 1.2 `save_character_look`：擁有與類別檢查、upsert（AC-CHAR-03、04、05、12）
- [x] 1.3 `purchase_character_item`：冪等、已擁有、不在架上、餘額不足（附差額）、單一交易扣款＋流水＋擁有（AC-SHOP-04、06、08、09）
- [x] 1.4 `grant_activity_coins` 與 `internal.coin_daily_goal`：7 天期限、當天合計、唯一鍵防重複、餘額與流水同一交易（AC-COIN-01..07、38）

## 2. API

- [x] 2.1 `src/types/api/character.ts`：look、colors、accessories、wallet、purchase 的 Zod schema；新增紀錄回應加 `coins`（舊回應沒有時預設為沒有獎勵）
- [x] 2.2 `routes/character.ts` 與 `services/character.ts`：六支 API 寫進 Swagger；錯誤碼 `item_not_owned`（403）、`already_owned`、`insufficient_coins`（409）加進 `_shared/errors.ts` 與 `src/types/api/errors.ts`；`openapi.test.ts` 加上新路徑
- [x] 2.3 `_shared/coins.ts` 的 `grantActivityCoins`，接進 `saveNewActivity`；失敗只記 log 不影響存檔；`changeActivity` 不呼叫（AC-COIN-08、09、10）
- [x] 2.4 Edge Function 單元測試：service 與 coins 模組（帶 AC 編號）
- [x] 2.5 `GET /wallet/grants?date=`：某一天本人的荷包蛋發放紀錄（運動獎勵、目標獎勵），寫進 Swagger，`openapi.test.ts` 加上路徑；service 單元測試（FR-COIN-01、02；首頁「已領取」用，見 3.9）

## 3. 前端

- [x] 3.1 型別照規格：`acquire` 改 `basic`／`goal`、拿掉 `priceCurrency`、`ColorEntry` 加 `price`、`PurchaseItemInput` 加 `itemKind`；名稱維持介面現有的（範例資料的價格與取得方式照規格同步）
- [x] 3.2 `api.http.ts`：`characterApi` 與 `shopApi.getWallet`、`purchaseItem` 改接後端；`buyGems`、`exchangeGems`、`claimWeeklyReward` 維持範例實作
- [x] 3.3 商店與衣櫃：目標款顯示條件，購買視窗顯示進度並分成兩步；餘額不足只顯示「還差 N 個」；拿掉兌換入口、鹹酥雞「+」與購買鹹酥雞分頁（AC-SHOP-01、02、06、AC-COIN-37）
- [x] 3.4 衣櫃的特殊顏色：未擁有時顯示條件、價格與「購買」，用 `PurchaseConfirmModal` 購買
- [x] 3.5 `CoinRewardSummary`：結果畫面顯示獲得的荷包蛋與明細、超過 7 天的說明（AC-COIN-12）
- [x] 3.6 拿掉首頁「送服裝」測試鈕與 `setSampleOwner`；前端測試改用 `vi.spyOn(characterApi／shopApi)`
- [x] 3.7 前端元件測試（帶 AC 編號）：AC-CHAR-02、03、04、05、08、AC-SHOP-01、02、04、06、08、AC-COIN-12、37
- [x] 3.8 NFR-COM 檢查：購買與儲存失敗以一般用語說明並可重試（NFR-COM-08）；鎖定狀態與「還差 N 個」不只靠顏色（NFR-COM-06）；360 px 不破版（NFR-COM-05）
- [x] 3.9 首頁「已領取」（#212 暫定標示，規格沒有）：今日運動目標以後端的目標獎勵發放紀錄為準（`useDailyGoalRewarded`、`shopApi.getCoinGrants`），達成每日目標但還沒到 10 分鐘加目標時不標示；本週卡片不標示（規格沒有每週獎勵）。首頁測試涵蓋：沒發不標、發了才標、沒達成不查（FR-COIN-02、06）

## 4. 資料庫與 API 整合測試（test:db）

- [x] 4.1 `supabase/tests/character.test.ts`：AC-CHAR-09、12、AC-SHOP-04、08、09，以及另一個使用者讀不到自己的造型與餘額（已寫好；照使用者決定，合併並部署到 dev 後再跑，見 5.4）
- [x] 4.2 `supabase/tests/coins.test.ts`：AC-COIN-01..10、38，以及兩筆紀錄同時新增只發一次（NFR-COIN-01）（已寫好；未滿 10 分鐘的情況手動紀錄建立不了，只在資料庫函式的測試涵蓋。合併後再跑）
- [x] 4.3 `supabase/tests/coins.test.ts`：`GET /wallet/grants` 列出那一天的運動獎勵與目標獎勵（15 分鐘只有運動獎勵，合計 25 分鐘才有目標獎勵）；其他日期與別人看不到；日期格式錯誤回 400（FR-COIN-01、02）（本機 Docker 從頭套用 migration 後，character、coins 共 31/31 通過）

## 5. 收尾

- [x] 5.1 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test` 通過；本機 `npm run test:db` 通過（d512ab5：lint 0 錯誤、format、typecheck 通過；test 1438/1440，失敗的元件展示頁與 AC-TRD-02 是逾時，dev 上同樣時好時壞，與本 PR 無關；本機 Docker `test:db -- character coins` 29/29）
- [x] 5.2 本機截圖：衣櫃、商店、購買確認（含餘額不足）、結果畫面的荷包蛋；手機與電腦、淺色與深色
- [x] 5.3 #188 合併後：`internal.coin_daily_goal` 改讀 `daily_goal_changes`，補 AC-COIN-39 的測試 [after: #188]
  - 2026-12-23 在 #188 合併 dev 時完成：新增 `20261223060000_coin_daily_goal_from_changes.sql`；`supabase/tests/coins.test.ts` 補 AC-COIN-39，`newUser` 把第一次設定的生效日往前移 30 天（紀錄多補在前幾天），AC-COIN-38 改用今天的紀錄。`test:db` 尚未執行（2026-12-24 已在 dev 專案執行並通過，見 5.4）
- [x] 5.4 合併後部署到 dev 專案，用兩台裝置確認造型同步（AC-CHAR-09）；同時跑 `npm run test:db -- character coins`
  - 2026-12-23：#200 合併後由 `deploy-dev.yml` 自動部署（套用 `20261223030000_create_character_system.sql`、部署 api），同日在 dev 專案跑 `test:db -- character coins` 31/31 通過
  - 2026-12-24：在 dev（df0378a，含 #188）跑完整的 `npm run test:db`，character、coins（含 AC-COIN-39）都通過；唯一失敗的是 `apiGateway.test.ts` 的登入 Cookie 數量，與本 change 無關，在 40-email-notifications 的封存 PR 修正。在 beta 網站用兩台裝置確認造型同步：首頁與運動中畫面的吉祥物都戴著棒球帽
