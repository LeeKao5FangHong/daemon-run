## 1. 資料庫兌換函式

- [x] 1.1 先寫 `supabase/tests/gemExchange.test.ts`：AC-COIN-14（鹹酥雞 50、荷包蛋 20 兌換 40 → 鹹酥雞 10、荷包蛋 60，兩種幣流水各一筆，`reason` exchange、`ref_id` 相同）、AC-COIN-15（鹹酥雞 30 兌換 40 → `insufficient_gems`，餘額不變、無流水）、AC-COIN-20（同一個 requestId 連送兩次含同時送出 → 鹹酥雞 20、荷包蛋 30，只兩筆流水）、AC-COIN-26（鹹酥雞 50 兌換 1 → 49 與 1）、同一個 requestId 換數量回 `conflict`、gems 為 0 或非整數回 `invalid_request`、FR-COIN-27（兌換後 `coin_earned_total` 不變）、前端 client 不能呼叫 `exchange_gems`；執行 `npm run test:db -- --mode localdb gemExchange` 確認新測試在沒有實作時失敗
- [x] 1.2 實作需求「Gems are exchanged for coins in a single idempotent transaction」的資料庫部分，依設計「兌換做成資料庫函式，比照購買」「用前端的 requestId 當兌換編號」「request_id 只寫在扣鹹酥雞那一筆」：新增 migration `supabase/migrations/20261228010000_create_exchange_gems.sql`：`public.exchange_gems(uuid, integer, uuid)` 鎖錢包、以 request_id 判斷重送與衝突、驗證數量與餘額、匯率 1:1、單一交易更新餘額並寫兩筆流水，只授權 `service_role`；套用到本機 Supabase（`supabase migration up`，不 reset）後 1.1 的資料庫層測試通過 [after: 1.1]

## 2. API 與型別

- [x] 2.1 `src/types/api/errors.ts` 與 `supabase/functions/_shared/errors.ts` 新增 `insufficient_gems`（409）；`src/types/api/character.ts` 新增 `exchangeRequestSchema`（gems 整數 1..2147483647、requestId uuid）與 `exchangeResponseSchema`（`{ wallet }`）；`services/character.ts` 新增 `exchangeGems` 把資料庫錯誤轉成 `EndpointError`；`services/character.test.ts` 的 `exchangeGems` 單元測試（成功、insufficient_gems、conflict、invalid_request）通過 [after: 1.2]
- [x] 2.2 `routes/character.ts` 註冊 `POST /shop/exchanges`，OpenAPI 說明寫明 FR-COIN-09、NFR-COIN-03、錯誤碼；`gemExchange.test.ts` 經 `callApi('POST /shop/exchanges')` 的 AC-COIN-14、15、20、26 測試全部通過，`supabase/functions/api/openapi.test.ts` 通過 [after: 2.1]

## 3. 前端接上 API

- [x] 3.1 `httpShopApi.exchangeGems` 改為 `apiClient.post('/shop/exchanges', { body, schema: exchangeResponseSchema })`，移除 `not_available`；`src/features/character/api.http.test.ts` 新增測試確認送出的路徑、body 與解析後的 `{ wallet }`，並通過 [after: 2.1]
- [x] 3.2 NFR-COM-08 檢查：API 回錯誤時兌換確認視窗顯示失敗說明、確認鈕可再按重試（沿用 `ExchangeModal` 的 `isError`）；以 `CharacterPages.test.tsx` 既有或新增的測試（名稱帶 AC-COIN-15）確認 [after: 3.1]

## 4. 驗證

- [x] 4.1 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm test` 通過；`npm run test:db -- --mode localdb` 中本 change 的測試通過（dev 上既有的 3 個失敗由 PR #263 處理，不在此修） [after: 3.2, 2.2]
- [x] 4.2 在本機 Supabase 實際操作：前端連本機後端，替測試帳號設定鹹酥雞餘額後從商店兌換，確認畫面餘額更新、`wallet_ledger` 兩筆流水正確，記錄結果 [after: 4.1]
