## 涵蓋的規格

- `docs/specs/07-character/coins.md`：「每週目標獎勵」一節；FR-COIN-28、29，以及每週目標獎勵沿用的 FR-COIN-05、07、22；NFR-COIN-01、02、04；AC-COIN-50..57；資料模型 CoinGrant（`type` 加 `weekly_goal`，`localDate` 是那一週的週一）；AC 的共同前提（AC-COIN-49 以前的前提包含「紀錄所在的那一週已經獲得每週目標獎勵」）
- `docs/specs/01-member/profile.md`：FR-PROF-07（每週目標預設 1 天，第一次修改當週生效，之後從下週一生效；只讀取，不改）
- `docs/specs/03-record-view/home.md`：FR-HOME-05（本週運動進度卡片；卡片上的「已領取」規格沒有，見 Decisions made 與 Open questions）

荷包蛋在規格中屬第二階段。組長 2026-12-21 同意 demo 前先做角色系統第一階段（#142，已完成）；每週目標獎勵是團隊之後決定加入的（規格 #229），使用者在 #236 要求實作。開始寫程式前會在站立會議說明，因為會動到首頁本週卡片與 #158 的示範程式。

## Why

團隊決定加入每週目標獎勵：一週有運動的天數達到那一週生效中的每週目標，獲得 10 個荷包蛋（規格 #229 已合併）。但後端目前只發運動獎勵與目標獎勵（#142、PR #200），首頁還留著 #158 的暫定示範（本週達標時領 100 個荷包蛋）；接後端後這個示範不發放，畫面和規格不一致。

## What Changes

- **資料庫**（新 migration）：
  - `coin_grants.type` 多一個值 `weekly_goal`；`local_date` 存那一週的週一，沿用（user_id, local_date, type）唯一鍵，同一週只發一次（NFR-COIN-01）。
  - `grant_activity_coins` 在運動獎勵與目標獎勵之後判斷每週目標獎勵，和它們在同一個交易、同一個錢包鎖內（NFR-COIN-02）：有運動的天數只算新增時 `localDate` 在 7 天內、未隱藏也未刪除的紀錄，同一天多筆算一天；每週目標用那一週生效中的值（`weekly_goal_changes`，沒有紀錄為 1）；達成而且那一週還沒發過，發 10 個（FR-COIN-28、29）。每週目標獎勵不受運動獎勵與目標獎勵每天 15 個的上限限制。
- **API**：新增紀錄回應的 `coins.items` 與 `GET /wallet/grants` 回應的 `type` 多一個值 `weekly_goal`（只新增值，向後相容）。
- **前端**：
  - 結果畫面的荷包蛋獎勵（`CoinRewardSummary`）列出「每週目標獎勵」（FR-COIN-07、AC-COIN-52）。
  - 拿掉 #158 的暫定每週獎勵：`shopApi.claimWeeklyReward`、`useWeeklyReward`、`WEEKLY_REWARD_COINS`（100 個）與「本週達標！獲得 N 荷包蛋」文案；獎勵數量只由後端判定（NFR-COIN-04）。
  - 首頁本週卡片依後端的每週目標獎勵發放紀錄標「已領取」（見 Decisions made）。
  - 改掉程式與測試裡「規格沒有每週獎勵」的註解與測試。
- **測試**：`supabase/tests/coins.test.ts` 補 AC-COIN-50..57；既有的荷包蛋測試照 AC 的共同前提，先讓紀錄所在的那一週已經有每週目標獎勵。

## Non-Goals

- **AC-COIN-58（煎蛋）**：煎蛋的累計進度（FR-COIN-27）與目標款自動獲得都還沒做，屬於下一個 change（目標款自動獲得）。本 change 的每週目標獎勵寫進 `coin_grants`，之後算累計時直接算進去。
- **荷包蛋明細頁**（FR-COIN-08）：還沒做。每週目標獎勵照常寫入流水（reason `earn`），之後的明細頁會列出。
- **每週目標的設定與生效規則**（FR-PROF-07、08）：#168 已完成，沿用 `weekly_goal_changes`，不改。
- **首頁的達標提示或動畫**：規格沒有；獎勵在結果畫面顯示，不另外發通知（FR-COIN-07）。
- **home.md 補「已領取」的規格**：要先在站立會議決定，改規格另開 docs PR（不在 change 裡改 `docs/specs/`）。

## Capabilities

### New Capabilities

無。

### Modified Capabilities

- `character-wallet`: 新增「新增紀錄發放每週目標獎勵」的需求；「New activities earn daily exercise and goal coins」補上每週目標獎勵另外計算，以及情境以「那一週已經獲得每週目標獎勵」為前提

## Impact

跨模組影響：

- **運動紀錄**：新增紀錄的流程（`supabase/functions/_shared/createActivity.ts` 呼叫 `grantActivityCoins`）不用改，判斷都在資料庫函式；回應的 `coins.items` 多一種 `weekly_goal`。結果畫面的荷包蛋獎勵（`src/features/record/components/CoinRewardSummary.tsx`）多一種原因文案。
- **紀錄查閱**：首頁本週卡片（`src/app/home/HomePage.tsx`）拿掉暫定的每週獎勵，改依發放紀錄標「已領取」。趨勢的持續運動週數不受影響。
- **會員**：沿用 `weekly_goal_changes` 的每週目標生效規則（FR-PROF-07），不改。
- **紀錄編修**：編輯、隱藏、刪除、還原不補發也不收回（FR-COIN-05），不用改。
- **通知、徽章**：無。

受影響的程式：

- `supabase/migrations/`（新 migration）、`supabase/tests/coins.test.ts`
- `src/types/api/character.ts`、`supabase/functions/api/services/character.ts`（`listCoinGrants` 的說明）
- `src/features/character/`（`api.ts`、`api.http.ts`、`api.sample.ts`、`types.ts`、`index.ts`、`hooks/useWeeklyReward.ts`，以及新的「本週每週目標獎勵發了沒」hook）
- `src/features/record/components/CoinRewardSummary.tsx`、`src/locales/zh-TW.ts`、`src/app/home/HomePage.tsx` 與對應的測試

既有資料：功能上線前新增的紀錄不補發（FR-COIN-22），上線後判斷時一樣算進天數。

## Decisions made

- **首頁本週卡片的「已領取」比照每日卡片**（使用者 2026-12-24 在 #236 確認）：以後端的每週目標獎勵發放紀錄為準，不用首頁的「已完成」代替，因為上線前新增的紀錄會讓本週顯示已完成，但不會補發獎勵。規格沒有這個標示，見 Open questions。
- **拿掉 #158 的暫定每週獎勵**：#142 當時把它列為 Non-Goal、先不動；現在規格有了正式的每週目標獎勵，改由新增紀錄時的後端判斷取代。

## Open questions

1. **「已領取」不在 home.md**：每日卡片的「已領取」是 #212 加的暫定標示，#142 已記錄這個缺漏；本週卡片比照做。要不要補進 home.md 待站立會議決定。
