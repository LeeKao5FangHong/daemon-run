## Context

- 荷包蛋的發放在 #142（PR #200）完成。新增紀錄（手動、GPX 匯入、GPS）第一次計算完成後，`saveNewActivity` 呼叫 `grantActivityCoins`，再由它呼叫資料庫函式 `grant_activity_coins(user, activity_id)`。函式的步驟：
  1. 找不到紀錄、日期超過最近 7 天（回 `isTooOld`）或是未來日期時，直接結束。
  2. 鎖住錢包，判斷運動獎勵與目標獎勵。
  3. 在同一個交易寫入發放紀錄（`coin_grants`）、餘額（`wallets`）與流水（`wallet_ledger`）。
  4. 回傳這筆紀錄得到的 `{ items, isTooOld }`：新增紀錄的回應放在 `coins`，結果畫面（`CoinRewardSummary`）依 `type` 顯示原因。
- `coin_grants.type` 的檢查只允許 `activity`、`daily_goal`，唯一鍵是（user_id, local_date, type）。
- 每週目標的生效規則（#168、#188）：
  - 每次修改都寫一筆 `weekly_goal_changes`，`effective_week_start` 是週一：第一次修改當週生效，之後的修改從下週一生效。
  - 某一週的每週目標，取 `effective_week_start` 不晚於那週週一的最後一筆，沒有則為 1。趨勢的持續運動週數（`internal.personal_records`）已經用這個規則。
  - `profiles.weekly_goal_count` 只是最後一次儲存的值。
- 目標款進度（`internal.character_progress`）已經有「新增時 `localDate` 在 7 天內」的計入條件：紀錄日期介於新增當天的當地日期往前 6 天到當天。FR-COIN-29 的天數用同一個定義。
- 前端還留著 #158 的暫定每週獎勵：
  - 首頁本週達標時呼叫 `shopApi.claimWeeklyReward`。範例資料會發 100 個（`WEEKLY_REWARD_COINS`），並跳出「本週達標！獲得 N 荷包蛋」；接後端的實作不發放。
  - 每日卡片的「已領取」由 `useDailyGoalRewarded` 依 `GET /wallet/grants` 判斷（#142 的決定）。
- `test:db` 只在本機跑，CI 不跑。它預設連共用的 dev 專案，那裡只放已合併的 migration，所以這個 PR 的 migration 要推到驗證用專案，再用 `npm run test:db -- --mode verify` 測（supabase/README.md）。測試用的是真正的時鐘，無法指定資料庫的 `now()`。
- PR 合併進 dev 後，GitHub Actions 的 Deploy dev 會自動把 migration 推到 dev 專案，並部署 `api` 函式。

## Goals / Non-Goals

**Goals:**

- 新增紀錄時由後端判斷每週目標獎勵，和運動獎勵、目標獎勵在同一個交易，同一週最多發一次（FR-COIN-28、29，NFR-COIN-01、02）。
- 結果畫面列出「每週目標獎勵 10」（FR-COIN-07、AC-COIN-52）。
- 首頁本週卡片依發放紀錄標「已領取」，並拿掉 #158 的暫定每週獎勵。
- `test:db` 涵蓋 AC-COIN-50..57；既有測試照 AC 的共同前提調整後仍通過。

**Non-Goals:**

- AC-COIN-58（煎蛋）、荷包蛋明細（FR-COIN-08）、每週目標的設定與生效規則（FR-PROF-07、08）、home.md 的規格修改：理由見 proposal。
- 每日的暫定獎勵視窗（`DailyRewardDialog`、`claimDailyReward`）：#236 只處理每週的暫定獎勵，這部分維持原狀。
- 不新增 API：首頁沿用 `GET /wallet/grants`。

## Decisions

### 每週目標獎勵在 grant_activity_coins 裡判斷

在現有函式判斷完運動獎勵、目標獎勵之後接著判斷每週目標獎勵：

- 共用前面的排除條件：超過 7 天、未來日期、找不到紀錄時都不判斷。
- 共用同一個錢包鎖，三種獎勵在同一個交易。

計算位置沿用 #142 已決定的資料庫函式，不是新的選擇。新增紀錄的流程（`saveNewActivity`、`grantActivityCoins`）不用改。回傳的 `items` 依序是運動獎勵、目標獎勵、每週目標獎勵，和 AC-COIN-52 結果畫面列出的順序相同。

替代方案：

- 另寫一個函式，由新增紀錄的流程多呼叫一次：多一次往返、變成兩個交易、錢包鎖要拿兩次，中途失敗會只發一部分。
- 在 `activities` 新增時用 trigger 判斷：寫入當下紀錄可能還沒計算完成（status 為 `recording` 或 `ended`），也沒辦法把結果放進新增紀錄的回應。

### coin_grants 的類型檢查加上 weekly_goal

新 migration 拿掉 `coin_grants` 原本的 `type` 檢查（建表時自動命名為 `coin_grants_type_check`），改成允許 `activity`、`daily_goal`、`weekly_goal`。

- 每週目標獎勵的 `local_date` 存那一週的週一（照 CoinGrant 的定義）。沿用（user_id, local_date, type）唯一鍵，所以同一週只會有一筆。
- 刪除檢查時不加 `if exists`：名稱不對就讓 migration 失敗，避免留下舊的檢查。

### 那一週的每週目標用 internal.coin_weekly_goal

新增 `internal.coin_weekly_goal(user, week_start)`，回傳 `weekly_goal_changes` 中 `effective_week_start` 不晚於 week_start 的最後一筆，沒有則為 1。

- 和 `internal.coin_daily_goal` 對應，規則同趨勢的持續運動週數。
- 不讀 `profiles.weekly_goal_count`：那是最後一次儲存的值，第一次之後的修改要到下週一才生效（AC-COIN-53）。
- 權限比照 `internal.coin_daily_goal`：撤銷 public、anon、authenticated，只給 service_role 執行。

### 有運動的天數沿用「新增時在 7 天內」的計入條件

數那一週（週一到週日）有幾個不同的 `local_date`。只算本人的紀錄，而且要同時符合：

- 沒有隱藏、沒有刪除、不在記錄中（status 不是 `recording`）。
- 新增時在 7 天內（同 `internal.character_progress` 的計入條件）。

剛新增的這筆一定算在內，因為超過 7 天的紀錄在前面就排除了。上線前新增的紀錄照樣算進天數，只是不補發（FR-COIN-22）。

替代方案：用首頁本週進度的天數。首頁不排除超過 7 天才補登的紀錄，會讓 AC-COIN-56 的那一週達成，所以不採用。

### 只在新增紀錄時判斷，之後不收回

只有 `grant_activity_coins` 會發每週目標獎勵。編輯、隱藏、刪除、還原紀錄與修改每週目標都不會呼叫它，所以這些流程不用改（FR-COIN-05）。刪掉再新增時，唯一鍵已經有那一週的紀錄，不會再發（AC-COIN-54）。

### 同時新增靠錢包鎖與唯一鍵

兩筆紀錄同時新增時，第二個呼叫會在錢包鎖等到第一個交易結束，之後的查詢看得到已寫入的紀錄與發放紀錄。寫發放紀錄用 `on conflict do nothing`，只有真的寫入時才加餘額、寫流水（AC-COIN-57）。這是運動獎勵與目標獎勵現有的做法。

### API 只新增 weekly_goal 這個值

- `coinGrantItemSchema` 的 `type` 多一個 `weekly_goal`，說明改成三種獎勵（FR-COIN-01、02、28）。新增紀錄回應的 `coins.items` 與 `GET /wallet/grants` 都用它。
- `GET /wallet/grants` 的說明補上「每週目標獎勵列在那一週的週一」。
- 前端的 `CoinGrant` 型別同步加上 `weekly_goal`。
- 結果畫面的原因文案：在 `zhTW.workout.coins.reasons` 加上 `weekly_goal: '每週目標獎勵'`。`CoinRewardSummary` 照 `type` 取文案，不用改。

### 首頁本週卡片用 useWeeklyGoalRewarded 判斷「已領取」

新增 hook `useWeeklyGoalRewarded(weekStart, isEnabled)`：

- 用 `shopApi.getCoinGrants` 查 `GET /wallet/grants?date=<這週週一>`，快取鍵是 `characterKeys.coinGrants`，結果有 `weekly_goal` 就回傳 true。
- `isEnabled` 為 false 時不查詢，回傳 false。

首頁的用法：

- 本週達成每週目標時才啟用；有發放紀錄時，在本週卡片的標題旁標「已領取」，樣式與位置同每日卡片。「已完成」與「N / M 天」照舊。
- 週一時兩個 hook 用同一個快取鍵，只發一次請求。
- 新增紀錄後回到首頁會重新查詢：React Query 預設在畫面掛載時重新抓過期的資料，和每日卡片相同。

元件表沒有這個 hook（「已領取」不在規格裡），名稱比照 #142 的 `useDailyGoalRewarded`。

替代方案：用首頁的「已完成」代替。上線前新增的紀錄會讓本週顯示已完成，但不會補發獎勵，所以不採用（使用者在 #236 確認）。

### 拿掉 #158 的暫定每週獎勵

- 刪除：`shopApi.claimWeeklyReward`（介面、http 與範例實作）、`useWeeklyReward` 和它的匯出、`WEEKLY_REWARD_COINS`、`zhTW.shop.weeklyReward`，以及對應的測試。
- 範例實作只給測試用，不模擬每週目標獎勵。首頁測試用 `vi.spyOn(shopApi, 'getCoinGrants')` 指定後端回傳的發放紀錄，和每日卡片的測試相同。

### 測試以台北的今天推算那一週

`test:db` 用的是真正的時鐘，所以 AC 裡「今天是週四」「2026-12-23」這類日期，改成以台北的今天推算：

- **之前的紀錄**：用 `insertRecord` 直接寫入，不會發荷包蛋，等於「還沒獲得」。如果日期超過最近 7 天、情境又要它「當天就新增」，用 admin 把 `created_at` 改到那一天。
- **觸發判斷的紀錄**：一律走新增紀錄的端點，驗證真正的流程。
- **同一週要放好幾天**（AC-COIN-50、53、54、57）：本週到今天為止的天數夠時用本週。不夠時（台北時間週一或週二）改用上週，這時上週至少還有 5 天在最近 7 天內。
- **AC-COIN-55、56**：情境本身是「補登 7 天內的上週紀錄」。台北時間週日時整個上週都超過 7 天，情境不可能發生，所以這兩個測試在週日跳過（`it.skipIf`），並在測試裡寫明原因。
- **每週目標**：用 `insertProfile(user, n)`，它會補一筆很久以前就生效的變更。AC-COIN-53 再更新個人資料改成 2 天，由 trigger 寫入下週一生效的變更。
- **既有的荷包蛋測試**（AC-COIN-01..12、37..39）照 AC 的共同前提：
  - 情境開始前，用 admin 為本週與上週各插入一筆每週目標獎勵的發放紀錄。只插入發放紀錄，不動餘額，所以預期的荷包蛋數量不變。
  - 有兩個測試會列出發放紀錄（`GET /wallet/grants`、同時新增），比較時要排除這些事先插入的紀錄，不然結果會隨星期幾變動。另一個 FR-COIN-04「明天的紀錄」會數全部的發放紀錄，改用不事先插入的帳號，也順便確認未來日期的紀錄不會先領走每週目標獎勵。

替代方案：在 `grant_activity_coins` 加一個測試用的「現在時間」參數。這樣正式函式會帶著只給測試用的參數，測試也要繞過新增紀錄的端點，所以不採用。

## Implementation Contract

**行為**

- 新增一筆紀錄（手動、GPX 匯入、GPS），而且它的 `localDate` 在最近 7 天內時，除了原本的運動獎勵與目標獎勵，還會判斷它所在的那一週：
  - 條件：有運動的天數達到那一週生效中的每週目標，而且那一週還沒發過。
  - 結果：發 10 個荷包蛋，回應的 `coins.items` 最後多一項 `{ type: 'weekly_goal', amount: 10 }`，結果畫面列出「每週目標獎勵 10」。
- 超過 7 天或未來日期的紀錄不判斷。編輯、隱藏、刪除、還原紀錄與修改每週目標，都不補發也不收回。
- 首頁本週卡片：本週達成每週目標，而且後端有這週的每週目標獎勵發放紀錄時，標題旁標「已領取」；沒有發放紀錄就不標。首頁不再自己發每週獎勵，也不再出現「本週達標！獲得 N 荷包蛋」。

**介面與資料**

- `coin_grants`：
  - `type` 為 `activity`、`daily_goal`、`weekly_goal` 其中之一。
  - `weekly_goal` 那一筆的 `local_date` 是那一週的週一，`activity_id` 是觸發的紀錄，`amount` 是 10。
  - 對應的流水 reason 為 `earn`、ref_id 是發放紀錄的 id，和發放紀錄在同一個交易寫入。
- `grant_activity_coins(user, activity_id)` 的簽名、權限（只給 service_role）與回傳格式 `{ items: { type, amount }[], isTooOld }` 都不變，只多一種 type。
- `internal.coin_weekly_goal(user, week_start) → smallint`：那一週生效中的每週目標，沒有變更紀錄時為 1。
- API：
  - `CoinGrantItem.type` 多 `weekly_goal`，新增紀錄回應的 `coins.items` 和 `GET /wallet/grants` 的 `items` 都適用。
  - `GET /wallet/grants?date=<週一>` 會列出那一週的每週目標獎勵。
- 前端：
  - `CoinGrant.type` 多 `weekly_goal`。
  - `zhTW.workout.coins.reasons.weekly_goal` 為「每週目標獎勵」。
  - 新 hook：`useWeeklyGoalRewarded(weekStart: string, isEnabled: boolean): boolean`。
  - `shopApi` 不再有 `claimWeeklyReward`。

**失敗時**

- 發放失敗時，`grantActivityCoins` 照舊記錄錯誤並回傳沒有荷包蛋，紀錄照樣儲存。三種獎勵在同一個交易，不會只發一部分。
- `GET /wallet/grants` 失敗時，首頁不標「已領取」，也不顯示錯誤（同每日卡片）。

**驗收**

- migration 推到驗證用專案後執行 `npm run test:db -- --mode verify coins`：
  - AC-COIN-50..57 各有測試，名稱帶 AC 編號；55、56 在台北時間週日跳過。
  - 既有的荷包蛋測試全數通過。
- 前端測試：
  - 結果畫面列出「每週目標獎勵」（AC-COIN-52）。
  - 首頁本週卡片有發放紀錄才標「已領取」，沒有就不標；沒達成每週目標時不查這週的發放紀錄。
  - `httpShopApi.getCoinGrants` 能解析 `weekly_goal`。
- `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test` 通過。

**範圍**

- 範圍內：上面列的 migration、資料庫函式、API 型別與說明、結果畫面文案、首頁本週卡片、拿掉暫定每週獎勵，以及這些部分的測試。
- 範圍外：煎蛋與目標款自動獲得、荷包蛋明細、每週目標的設定、每日的暫定獎勵視窗、home.md 的規格修改。

## Risks / Trade-offs

- [舊版前端解析不了 `weekly_goal`] 前端用 Zod 驗證回應，舊版的 enum 沒有 `weekly_goal`，解析失敗就會顯示錯誤，但紀錄其實已經存了。每週目標預設 1 天，幾乎每個人每週的第一筆紀錄都會遇到。→ 合併前只推到驗證用專案；合併後 Deploy dev 會自動推到 dev 專案，所以在 PR 說明與合併時提醒組員把本機分支更新到最新的 dev。用驗證用專案測這個 PR 時，也要告知同時在那裡測其他 PR 的人。
- [週日跳過兩個測試] 台北時間週日跑 `test:db` 時，AC-COIN-55、56 會顯示 skipped。→ 測試裡寫明原因；審 PR 的人在週一到週六跑一次。
- [首頁「已領取」與進度不一致] 領到每週目標獎勵後再隱藏紀錄，本週可能變成未達成，卡片就不會標「已領取」（獎勵不收回）。這和每日卡片相同，規格沒有定義。
- [時區] 7 天的範圍依使用者目前的時區，計入條件依紀錄的時區（同目標款進度）。換過時區的人在邊界上可能差一天，沿用既有做法。

## Migration Plan

1. 新 migration（排在 dev 最新的 migration 之後；開 PR 前確認沒有和其他開著的 PR 撞號）：
   - 換掉 `coin_grants` 的類型檢查。
   - 新增 `internal.coin_weekly_goal`。
   - 用 `create or replace` 改寫 `grant_activity_coins`，保留原本的權限。
2. 合併前：用 `npx supabase db push --remote --yes` 推到驗證用專案（`config.toml` 連結的就是它），再執行 `npm run test:db -- --mode verify`。
3. 合併到 dev 後：Deploy dev 會自動推 migration、部署 `api` 函式（這次改到 `src/types`，函式的 Swagger 說明也會更新）。合併的人到 Actions 確認這次的 run 成功。
4. 回復：用新的 migration 還原 `grant_activity_coins` 的舊版內容，就會停止發放（已推到 dev 專案的 migration 不能修改）；已經發出的每週目標獎勵保留，因為餘額與流水都已寫入。要還原類型檢查時，先決定既有的 `weekly_goal` 發放紀錄怎麼處理。

## Open Questions

1. home.md 沒有「已領取」：本週卡片比照每日卡片標示，要不要補進規格，待站立會議決定（見 proposal）。
