## Context

前端角色系統已完成畫面，介面定義在 `src/features/character/api.ts`（`CharacterApi` 4 個方法、`ShopApi` 5 個方法），目前接 `api.sample.ts`（localStorage）。後端沒有任何角色系統的資料表。新增紀錄的三種來源都經過 `supabase/functions/_shared/createActivity.ts` 的 `saveNewActivity`，這是接上運動獎勵的唯一位置。

## Goals / Non-Goals

**Goals**：造型、擁有、荷包蛋餘額存到後端並跨裝置一致；荷包蛋可以靠運動取得並用來購買配件與顏色；前端改接後端。

**Non-Goals**：見 proposal.md（目標款自動獲得、鹹酥雞、明細頁等）。

## Decisions

### 資料表（migration `20261223030000_create_character_system.sql`）

檔名的時間晚於 dev 與其他開著的 PR（#185 用 `20261220010000`、#40 第二部分用 `20261221010000`），避免版本號重複或排在已部署的 migration 之前。

| 資料表 | 主鍵 | 重點欄位 |
| --- | --- | --- |
| `character_colors` | `id text` | name、hex、acquire（`default`／`goal`）、price（smallint，預設色為 null）、unlock_rule jsonb、sort_order、status |
| `accessories` | `id text` | name、category（`face`／`hat`／`accessory`）、acquire（`basic`／`goal`）、price、unlock_rule、sort_order、status |
| `user_colors`、`user_accessories` | (user_id, item_id) | acquired_at、source（`purchase`／`unlock`） |
| `character_looks` | user_id | color_id、face_id、hat_id、accessory_id（各自外鍵到目錄）、updated_at |
| `wallets` | user_id | coin_balance、gem_balance（check ≥ 0）、updated_at |
| `wallet_ledger` | id | user_id、currency、delta、reason（`earn`／`gem_purchase`／`item_purchase`／`exchange`／`adjust`）、ref_id text、balance_after、request_id uuid unique、created_at |
| `coin_grants` | id | user_id、local_date、type（`activity`／`daily_goal`）、amount、activity_id（`on delete set null`）、created_at；unique (user_id, local_date, type) |

- **物品 id 用文字**（`cap`、`beanie`、`default`、`rainbow`…）：沿用前端圖檔的鍵（proposal.md Open question 1）。
- **預設色不寫進 `user_colors`**：`acquire = 'default'` 的顏色視為每個人都擁有。沒有 `character_looks` 那一列時，造型為預設色、三類不佩戴；沒有 `wallets` 那一列時餘額為 0。這樣新使用者不需要在註冊流程多寫資料。
- **目錄種子**：照 coins.md 道具表 15 件配件與 6 種顏色（預設色加 5 種特殊顏色），名稱照 #189 之後的規格（與介面相同）；unlock_rule 用前端現有的 metric（`winter_activity_count`、`walk_count`…），第一階段只用來顯示條件文字。
- **RLS**：目錄給 authenticated 讀；擁有、造型、餘額、流水、發放紀錄只能讀自己的（NFR-COM-02）；所有寫入只經過下列 security definer 函式，只給 service_role 執行。

### 資料庫函式（單一交易）

- `save_character_look(user, color_id, face_id, hat_id, accessory_id)`：檢查每個欄位都已擁有（預設色免檢查）且類別相符，不符就丟錯，api 轉成 403 `item_not_owned`（FR-CHAR-14、AC-CHAR-12）；upsert `character_looks`，同一使用者併發時以最後一次為準（NFR-CHAR-03）。
- `purchase_character_item(user, kind, item_id, request_id)`：
  1. `request_id` 已存在 → 直接回傳當時的結果（冪等，NFR-SHOP-02、AC-SHOP-08）。
  2. 物品不存在或不在架上（status ≠ active）→ `not_found`；已擁有 → `already_owned`（FR-SHOP-06、AC-SHOP-09）；預設色不能買。
  3. `select … for update` 鎖住錢包，餘額不足 → `insufficient_coins`，附差額（FR-SHOP-05、AC-SHOP-06）。
  4. 扣款、寫流水（reason `item_purchase`、ref_id 物品 id、request_id）、加入擁有（source `purchase`），全在同一個交易（FR-SHOP-09、10）。
  價格一律讀目錄，不接受前端傳來的金額（NFR-SHOP-03）。目標款也能購買（FR-COIN-10）。
- `grant_activity_coins(user, activity_id)`：見下一節。

### 運動獎勵（coinGranter）

`saveNewActivity` 在徽章判斷之後呼叫 `grantActivityCoins`（`_shared/coins.ts`），由它呼叫 `grant_activity_coins`。函式在一個交易內：

1. 讀這筆紀錄的 `local_date` 與使用者時區的今天；`local_date` 不在最近 7 天內（早於今天減 6 天）→ 不發，回傳 `isTooOld: true`（FR-COIN-04、AC-COIN-07）。
2. 加總同一天未隱藏、未刪除、非紀錄中的 `moving_sec`。
3. 合計 ≥ 600 秒 → 嘗試寫入 `activity` 10 個；有生效中的每日目標且合計 ≥ 600 + 目標 × 60 → 嘗試寫入 `daily_goal` 5 個。都用 `insert … on conflict do nothing`，唯一鍵保證每天每種只發一次，併發也一樣（NFR-COIN-01）。
4. 真的寫入的那幾筆才加餘額、寫流水（reason `earn`、ref_id 為 coin_grants.id），與發放紀錄同一個交易（NFR-COIN-02）。
5. 回傳這次發了哪些（`[{ type, amount }]`）與 `isTooOld`。

只在新增時呼叫，`changeActivity` 不呼叫，所以編輯、隱藏、刪除、還原不補不收；刪掉再新增時唯一鍵擋住（FR-COIN-05、AC-COIN-08、09、10）。上線前的紀錄不會被補發，因為只有新增當下才判斷（FR-COIN-22）。

**生效中的每日目標**（FR-COIN-23）：#188 會新增 `daily_goal_changes` 與「某天生效的目標」的規則。本 change 先用 `profiles.daily_goal_minutes`，寫在獨立的 SQL 函式 `internal.coin_daily_goal(user, date)` 裡；#188 合併後只改這個函式，改成讀 `daily_goal_changes`（任務 5.3）。在那之前 AC-COIN-39（改目標後今天仍用舊目標）不成立，其他 AC 不受影響。

發放失敗不能讓紀錄存檔失敗：`grantActivityCoins` 例外時記 log、回傳空結果（紀錄已經寫入，比照徽章判斷的處理）。

### API（`routes/character.ts`，寫進 Swagger）

| 方法與路徑 | 回應 | 錯誤 |
| --- | --- | --- |
| `GET /character/look` | `{ colorId, faceId, hatId, accessoryId, updatedAt }` | unauthorized |
| `PUT /character/look` | 同上 | 403 `item_not_owned`、400 invalid_request |
| `GET /character/colors` | `{ items: ColorEntry[] }` | |
| `GET /character/accessories` | `{ items: AccessoryEntry[] }` | |
| `GET /wallet` | `{ coinBalance, gemBalance }` | |
| `GET /wallet/grants?date=YYYY-MM-DD` | `{ items: { type: 'activity' \| 'daily_goal'; amount }[] }`：那一天本人的荷包蛋發放紀錄 | 400 invalid_request |
| `POST /shop/purchases` `{ itemKind: 'accessory' \| 'color', itemId, requestId }` | `{ wallet, itemKind, itemId }` | 404 `not_found`、409 `already_owned`、409 `insufficient_coins`（附 `shortfall`） |

新增紀錄的三支 API（manual、import-gpx、gps）回應多一個 `coins: { items: { type: 'activity' \| 'daily_goal'; amount: number }[]; isTooOld: boolean }`（向後相容）。Schema 放在 `src/types/api/character.ts`，前後端共用。

### 前端

- `api.http.ts`：`characterApi` 4 個方法、`shopApi.getWallet` 與 `purchaseItem` 改接後端。`buyGems`、`exchangeGems` 沒有後端，入口隱藏，呼叫到就失敗；`claimWeeklyReward`（首頁每週達標的示範，#158 暫定，規格沒有每週獎勵）接後端後不發放：範例版會跳「獲得 100 荷包蛋」但真的餘額不會變，所以改成不發，示範只留在測試裡。
- **首頁「已領取」**（#212 加的暫定標示，規格沒有；使用者 2026-12-23 決定）：今日運動目標卡片以後端的目標獎勵發放紀錄為準，`GET /wallet/grants` 有今天的 `daily_goal` 才標示。目標獎勵在新增紀錄時發放，門檻是當天合計 10 分鐘加上每日目標，比首頁的「已達成」高（FR-COIN-02、06），所以不能用首頁的達成判斷。本週卡片不標示（規格沒有每週獎勵）。查詢放在 `useDailyGoalRewarded`（`shopApi.getCoinGrants`，還沒達成每日目標時不查）；這個 Hook 不在 coins.md 元件表，只是讀發放紀錄給首頁用，名稱照用途取。回到首頁或切回視窗時 TanStack Query 會重新查詢，新增紀錄後回首頁就會更新。
- **型別照規格**：`AccessoryEntry.acquire` 改為 `basic`／`goal`，拿掉 `priceCurrency`（只有荷包蛋）；`ColorEntry` 加 `price`；`PurchaseItemInput` 加 `itemKind`。拿掉 `progress`（只顯示條件）與 `UnlockMetric` 的 `tbd`、`achievement`，加上 `run_count`、`week_streak`。商店的顏色卡片只顯示條件與價格，註明在角色衣櫃購買。
- **名稱與圖檔**：名稱與 id 都維持介面現有的，圖檔不動。
- **FR-COIN-18 上線前做法**：`PurchaseConfirmModal` 餘額不足時只在名稱下方用紅字顯示「還差 N 個荷包蛋」，「購買」不能按（AC-COIN-37）。使用者決定不放「運動可以獲得荷包蛋」的說明（畫面太多字），規格的 FR-COIN-18、AC-COIN-37 與 shop.md 已在同一個 PR 改成只顯示差額；拿掉兌換入口（`ExchangeModal`）、錢包列鹹酥雞旁的「+」與「購買鹹酥雞」分頁。元件程式保留給鹹酥雞的 change 再接回。
- **顏色購買**（使用者決定在衣櫃購買）：衣櫃點未擁有的特殊顏色時，鎖定說明顯示條件、價格與「購買」，用同一個 `PurchaseConfirmModal`。
- **結果畫面**：新增 `CoinRewardSummary`（coins.md 元件表），放在 `WorkoutResult` 的徽章區塊附近：顯示「獲得 N 個荷包蛋」與明細（運動獎勵 10、目標獎勵 5）；`isTooOld` 時說明「超過 7 天的紀錄不會獲得荷包蛋」；沒獲得的其他情況不顯示（FR-COIN-07、AC-COIN-12）。沒有設計稿，先用暫定版面。從紀錄列表新增或匯入的紀錄沒有結算頁，荷包蛋接在「建立成功」的提示後面（例如「建立成功，獲得 10 個荷包蛋」）。
- **拿掉**：首頁「送服裝」測試鈕（`useGrantTestOutfit`）與 `setSampleOwner` 的帳號切換；`api.sample.ts` 保留給測試。

## Risks / Trade-offs

- **前端改動較多**：型別改名會碰到衣櫃、商店多個元件與測試；以既有元件測試確認行為不變。
- **#188 的順序**：目標獎勵在 #188 合併前用個人資料的每日目標，修改目標當天就會影響判斷；只影響 AC-COIN-39，#188 合併後補上。
- **範例資料不搬移**：大家的造型與 1,280 個範例荷包蛋會消失；PR 說明與站立會議先告知。

## Migration Plan

合併後跑 `/cloud-update`（或 dev 部署流程）套用 migration 與 api 函式；只新增資料表與函式，不改既有資料，可以直接上。

## Open Questions

見 proposal.md。

- **「已領取」不在規格**：#212 在首頁加的「已領取」標示，docs/specs 的 home.md 沒有；要不要補進規格待團隊決定。

- **購買視窗分兩步**（使用者 2026-12-21 調整）：第一步標題是物品名稱，列出差額（不足時）、免費獲得的條件與進度條「12 / 15」、價格，按鍵「取消」「購買」；按「購買」後才顯示「確認購買？」、價格與購買後餘額，按鍵「取消」「確認購買」。
- **進度**：`internal.character_progress` 依 coins.md「條件的定義」算出各條件的目前數值，只算新增時 localDate 在 7 天內、沒有隱藏也沒有刪除的紀錄（FR-COIN-16）；連續達成天數以目標獎勵的日期計算，連續週數用個人資料目前的每週目標天數。目錄 API 每一項多 `progress`（沒有條件時為 null）。卡片與衣櫃說明列暫時仍只顯示條件。
- **衣櫃購買改到商店**（使用者 2026-12-22 調整）：衣櫃說明列的「購買」（顏色）與「前往商店」（配件）都前往商店，並用路由 state 直接打開那件商品的購買視窗（`shopLink.ts`），打開後清掉 state。商店也能買特殊顏色，衣櫃不再有購買視窗。
- **未擁有的商店卡片**：跟衣櫃一樣圖半透明、右上角小鎖頭，不遮住商品；配件與顏色都可直接點開購買。
