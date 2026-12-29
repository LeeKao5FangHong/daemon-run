## Why

涵蓋規格：`docs/specs/07-character/coins.md` 的 FR-COIN-09、FR-COIN-18（只到後端可兌換）、FR-COIN-27，NFR-COIN-03、NFR-COIN-04，NFR-COM-08；AC-COIN-14、AC-COIN-15、AC-COIN-20、AC-COIN-26；資料模型 Wallet、WalletLedger（`docs/specs/07-character/README.md`）。需求來源：issue #266。

商店的兌換畫面（`ExchangeModal`、`useExchangeGems`、荷包蛋旁的「+」）已經做好，但後端沒有兌換：`src/features/character/api.http.ts` 的 `exchangeGems` 直接回 `not_available`，`supabase/functions/api/routes/character.ts` 沒有兌換路由，資料庫也沒有兌換函式。#216 接上綠界購買鹹酥雞後，使用者買得到鹹酥雞卻換不成荷包蛋。兌換屬第二階段最後，issue #266 明確要求現在做。

## What Changes

- 新增資料庫函式 `public.exchange_gems(p_user_id, p_gems, p_request_id)`：鎖住錢包，在同一個交易內驗證數量與餘額、扣鹹酥雞、加荷包蛋（匯率 1:1，寫在函式裡），寫兩筆 `wallet_ledger`（`reason = 'exchange'`，`ref_id` 都填這次的兌換編號）。
- 同一個 `request_id` 重送只兌換一次，回傳目前的餘額；同一個 `request_id` 換了數量時回 `conflict`；鹹酥雞不足時回 `insufficient_gems`，餘額不變。
- 新增 API `POST /api/v1/shop/exchanges`（OpenAPI 說明、`src/types/api/character.ts` 的請求與回應 schema、錯誤碼 `insufficient_gems`）。
- 前端 `httpShopApi.exchangeGems` 改呼叫這支 API，畫面不變。

## Non-Goals

- 確認視窗顯示「兌換後兩種幣的餘額」（FR-COIN-09 的畫面部分）：目前畫面只顯示數量，另開 issue 處理。
- 購買確認視窗荷包蛋不足時提供兌換並帶入差額（FR-COIN-18、AC-COIN-32、AC-COIN-33）：另開 issue 處理。
- 鹹酥雞儲值（#216）。

## Capabilities

### New Capabilities

（無）

### Modified Capabilities

- `character-wallet`: 新增「鹹酥雞依匯率單向兌換成荷包蛋，單一交易且可重送」的需求。

## Impact

- 跨模組影響：會員（角色系統的煎蛋累計進度，FR-COIN-27）→ 不需處理，兌換不寫 CoinGrant；運動紀錄、紀錄查閱、紀錄編修、通知、徽章：無。
- 新增 supabase/migrations/20261228010000_create_exchange_gems.sql
- 修改 supabase/functions/api/routes/character.ts、supabase/functions/api/services/character.ts、supabase/functions/_shared/errors.ts、src/types/api/character.ts、src/types/api/errors.ts、src/features/character/api.http.ts
- 測試：supabase/tests/coins.test.ts（或新的 supabase/tests/gemExchange.test.ts）、supabase/functions/api/services/character.test.ts
- 與 #216（PR #264）在 src/types/api/errors.ts、supabase/functions/_shared/errors.ts、src/features/character/api.http.ts 的相鄰行可能有合併衝突。

## Open Questions

- 規格的 `refId` 是「每次兌換產生一個 UUID」；本 change 直接用前端送來的 `requestId` 當兌換編號（每次開啟兌換視窗產生一個 UUID），不另外產生。若需要分開，再調整。
