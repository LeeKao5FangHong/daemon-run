## Context

角色系統（#142）已有錢包 `public.wallets`、只新增不修改的流水 `public.wallet_ledger`（`reason` 已包含 `exchange`，`request_id uuid unique`），以及購買函式 `public.purchase_character_item`：先用 `internal.lock_wallet` 鎖住錢包，再以 `request_id` 判斷重送。前端兌換畫面（`ExchangeModal`、`useExchangeGems`、`ShopPage` 的 `openExchange`／`confirmExchange`）已完成，每次開啟兌換視窗產生一個 `requestId`，送出 `{ gems, requestId }`，成功後用回傳的 `wallet` 更新快取；但 `httpShopApi.exchangeGems` 目前直接拒絕（`not_available`）。

## Goals / Non-Goals

**Goals:**

- 後端單一交易完成兌換，可重送，匯率與餘額由後端判定（FR-COIN-09、NFR-COIN-03、04）。
- 提供 `POST /api/v1/shop/exchanges`，前端接上後兌換畫面在真後端可用。

**Non-Goals:**

- 確認視窗顯示兌換後兩種幣的餘額（FR-COIN-09 畫面部分）、購買確認視窗荷包蛋不足時提供兌換（FR-COIN-18、AC-COIN-32、33）：都是前端畫面，另開 issue。
- 鹹酥雞儲值（#216）。

## Decisions

### 兌換做成資料庫函式，比照購買

`public.exchange_gems(p_user_id uuid, p_gems integer, p_request_id uuid) returns jsonb`，`security invoker`、`set search_path = ''`，只授權給 `service_role`。流程：`internal.lock_wallet` 鎖錢包 → 查 `request_id` → 驗證數量與餘額 → 更新 `wallets` 兩個欄位 → 寫兩筆流水。替代方案是在 Edge Function 裡用多個查詢組成，但 supabase-js 無法跨查詢開交易，不能保證 NFR-COIN-03。

### 用前端的 requestId 當兌換編號

規格要求兩筆流水的 `refId` 填同一個兌換編號（每次兌換一個 UUID）。前端每次開啟兌換視窗產生一個 `requestId`，一次兌換正好對應一個 `requestId`，所以 `ref_id` 直接填 `requestId` 的文字，不另外產生 UUID。替代方案（後端另產 UUID）要多存一個欄位才能從 `request_id` 找回同一次兌換，沒有好處。

### request_id 只寫在扣鹹酥雞那一筆

`wallet_ledger.request_id` 有 unique 限制，兩筆不能同值。扣鹹酥雞的那筆寫 `request_id`，加荷包蛋的那筆 `request_id` 為 null；兩筆用 `ref_id` 對應。重送判斷只查 `request_id`。

### 重送與衝突

- 找到同一個 `request_id` 的流水，而且屬於本人、`reason = 'exchange'`、`currency = 'gem'`、`delta = -p_gems`：視為重送，回傳目前餘額，不再異動。
- 找到但屬於別人、別的 reason（例如購買用過的 requestId），或數量不同：回 `{ error: 'conflict' }`，不異動。不回 `not_found`，因為兌換沒有「找不到的物品」。

### 錯誤碼與驗證

- 新增錯誤碼 `insufficient_gems`（HTTP 409，比照 `insufficient_coins`），餘額不足時回傳，不帶差額。
- 請求 schema：`gems` 為整數，1 ≤ gems ≤ 2147483647（PostgreSQL `integer` 上限，超過時資料庫無法轉型）；不符回 `invalid_request`。資料庫函式另外檢查 `p_gems < 1` 回 `invalid_request`，避免繞過 API 直接呼叫。
- 匯率 1:1 寫成函式內的常數 `coins_per_gem constant integer := 1`，不從請求讀取（NFR-COIN-04）。

## Implementation Contract

**Behavior**

- `POST /api/v1/shop/exchanges`，需要登入（cookie session，寫入要帶 `X-Requested-With: daemon-run`）。
- 請求：`{ "gems": <integer ≥ 1>, "requestId": "<uuid>" }`。
- 成功 200：`{ "wallet": { "coinBalance": <int>, "gemBalance": <int> } }`，為兌換後（或重送時目前）的餘額。
- 失敗：`invalid_request`（400）、`unauthorized`（401）、`insufficient_gems`（409，餘額不變）、`conflict`（409，同一個 requestId 數量不同或用在別的操作）。
- 流水：每次成功兌換新增兩筆 `wallet_ledger`：`(currency 'gem', delta -N, reason 'exchange', ref_id requestId, request_id requestId)` 與 `(currency 'coin', delta +N, reason 'exchange', ref_id requestId, request_id null)`，`balance_after` 各為該幣兌換後的餘額。
- 不寫 `coin_grants`，`get_character_progress` 的 `coin_earned_total` 不變（FR-COIN-27）。
- 前端 `httpShopApi.exchangeGems({ gems, requestId })` 呼叫上述 API，回傳 `{ wallet }`；錯誤以 `ApiError` 丟出，畫面沿用既有的失敗提示與重試（NFR-COM-08）。

**Interface / data shape**

- 資料庫：`public.exchange_gems(uuid, integer, uuid) returns jsonb`，回 `{ coinBalance, gemBalance }` 或 `{ error: 'invalid_request' | 'insufficient_gems' | 'conflict' }`。
- `src/types/api/character.ts`：`exchangeRequestSchema`、`exchangeResponseSchema`（型別 `ExchangeRequest`、`ExchangeResponse`）。
- `supabase/functions/api/services/character.ts`：`exchangeGems(admin, userId, request)`。

**Acceptance**

- `npm run test:db -- --mode localdb` 中 AC-COIN-14、15、20、26、FR-COIN-27 與權限的測試通過。
- `supabase/functions/api/services/character.test.ts` 的 `exchangeGems` 單元測試、`src/features/character/api.http.test.ts`通過。
- 本機 Supabase 上用前端實際兌換一次成功，餘額與流水正確。

**Scope**

- In：migration、API 路由與 OpenAPI、schema、錯誤碼、`api.http.ts`、測試。
- Out：兌換與購買確認視窗的畫面調整、儲值。

## Risks / Trade-offs

- [與 #216（PR #264）的合併衝突] → 兩邊都在 `errors.ts` 錯誤碼列表結尾與 `api.http.ts` 的 `buyGems`／`exchangeGems` 相鄰行加東西；後合併的一方解衝突，保留兩邊。
- [migration 時間戳] → #216 的 migration 為 20261225、20261226，本 change 用 20261228010000，排在後面；本函式不依賴 #216 的表。
