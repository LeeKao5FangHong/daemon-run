## 1. 準備

- [ ] 1.1 讓本機開發伺服器能透過 Cloudflare Tunnel 連線（「本機以 Cloudflare Tunnel 測試綠界」）：`vite.config.ts` 的 `server.allowedHosts` 加上 `.trycloudflare.com`，並在 `docs/conventions/README.md` 新增「本機測試綠界付款」一節，寫明安裝 `cloudflared`（`winget install --id Cloudflare.cloudflared`）、`cloudflared tunnel --url http://localhost:5173`、`API_PROXY_TARGET` 指向本機 Supabase、要設定的環境變數（`APP_URL`、`ECPAY_CALLBACK_BASE_URL`、`ECPAY_*`）、從 tunnel 網址開前端並登入、網址每次會變要重啟函式、測完關閉。驗證方式：使用者啟動 tunnel 後，從 `https://<隨機>.trycloudflare.com` 能開啟前端並登入、`/api/v1/wallet` 經轉發回應正常；`npm run build` 不受影響
- [ ] 1.2 從綠界文件 https://developers.ecpay.com.tw/2902/ 取得檢查碼範例的輸入參數、HashKey、HashIV 與預期的 CheckMacValue，作為 3.1 的單元測試固定值。驗證方式：範例值記在 `supabase/functions/_shared/ecpay.test.ts` 的測試資料，並註明來源網址

## 2. 資料庫

- [ ] 2.1 新增 migration 建立「鹹酥雞訂單資料表與綠界訂單編號」：`public.gem_orders`（欄位、check、unique 照 design）、`gem_orders: read own` 列級權限，以及 `public.create_gem_order`（金額由方案決定，方案不在 30／50／100／150／300 內丟錯）。驗證方式：`supabase/tests/gemOrders.test.ts` 測建立 30 個方案得到金額 30、pending、20 碼 `provider_order_id`；他人用自己的 session 讀不到這筆訂單；`npm run test:db` 通過
- [ ] 2.2 [after: 2.1] 實作「入帳在資料庫函式內單一交易完成」：`public.settle_gem_order` 依 design 回傳 paid／duplicate／amount_mismatch／failed／not_found，paid 時同一交易改訂單、增加鹹酥雞、寫一筆 reason `gem_purchase` 的流水。驗證方式：`supabase/tests/gemOrders.test.ts` 的「AC-SHOP-11 completed payment credits gems」（12 → 42、流水 +30）、「AC-SHOP-13 duplicate success notification」（再送一次餘額不變、流水仍一筆）、「AC-SHOP-17 amount mismatch」（金額 50 不入帳、訂單仍 pending）、RtnCode 不是 1 時訂單改 failed 且不入帳；同時送出兩次相同通知仍只入帳一次（Redelivered notifications credit once）

## 3. 綠界模組與後端 API

- [ ] 3.1 [after: 1.2] 實作「綠界模組：檢查碼與付款參數」（`supabase/functions/_shared/ecpay.ts`）：`ecpayConfigOf`（含選填 `ECPAY_CALLBACK_BASE_URL`，預設 `${SUPABASE_URL}/functions/v1/api`）、`computeCheckMacValue`、`verifyCheckMacValue`（固定時間比較）、`buildCheckoutFields`（`ChoosePayment=Credit`、`EncryptType=1`、`CustomField1` 為訂單 id、三個回呼網址）。驗證方式：`supabase/functions/_shared/ecpay.test.ts` 用 1.2 的範例值得到相同檢查碼；`-_.!*()` 不被編碼、空白為 `+`；改動任一欄位後驗證失敗；`ECPAY_ENV` 決定付款網址；缺任一必要環境變數、或 `ECPAY_CALLBACK_BASE_URL` 不是 https 時 `ecpayConfigOf` 回 `undefined`；有無 `ECPAY_CALLBACK_BASE_URL` 時 `ReturnURL`、`OrderResultURL` 分別為設定值或預設值加 `/v1/payments/ecpay/notify`、`/return`
- [ ] 3.2 [after: 2.1, 3.1] 實作「鹹酥雞訂單 API」：`POST /api/v1/gem-orders` 回 201 `{ orderId, action, fields }`、綠界設定或 `APP_URL` 缺少時回 503 `payment_unavailable`；`GET /api/v1/gem-orders/{id}` 回訂單狀態、他人或不存在回 404；request／response schema 放 `src/types/api/character.ts`，兩個路由寫進 OpenAPI。驗證方式：`supabase/tests/gemOrders.test.ts` 測建立訂單回傳的 `fields` 含正確 `TotalAmount` 與可通過 `verifyCheckMacValue` 的 `CheckMacValue`、前端傳入不在方案內的 gems 回 400、他人訂單 404；`supabase/functions/api/openapi.test.ts` 通過
- [ ] 3.3 [after: 2.2, 3.1] 實作「綠界端點排除 CSRF 檢查並改用表單解析」與「付款結果通知回應」（`gemOrderWebhook`，`POST /api/v1/payments/ecpay/notify`）：檢查碼錯或 `MerchantID` 不符回 400 `0|CheckMacValue Error`；`ECPAY_ENV=production` 的 `SimulatePaid=1` 不入帳；其餘呼叫 `settle_gem_order` 並回 `text/plain` 的 `1|OK`；記錄只含訂單編號與原因。實作 Validate payment notifications before crediting。驗證方式：`supabase/tests/gemOrders.test.ts` 的「AC-SHOP-16 invalid check value」（回失敗、不入帳、訂單仍 pending）、正式環境模擬付款不入帳、測試環境模擬付款入帳、回應本文恰為 `1|OK`；不帶 `X-Requested-With` 的表單 POST 能進到這個端點，其他路由仍回 `csrf_rejected`（`supabase/functions/api/app.test.ts`）
- [ ] 3.4 [after: 3.3] 實作「返回商店的網址與結果區分」的後端部分（`POST /api/v1/payments/ecpay/return`）：檢查碼正確時 303 轉到 `${APP_URL}/shop?tab=gem&order=<CustomField1>&result=done`，錯誤或缺欄位時轉到 `${APP_URL}/shop?tab=gem`；不改訂單狀態。驗證方式：`supabase/functions/api/app.test.ts` 測兩種轉址的 `Location` 與狀態碼 303，並確認訂單狀態不變

## 4. 前端與本機實測

- [ ] 4.1 實作 Gem pack catalog：`GemPack` 與 `GEM_PACKS` 改為 30、50、100、150、300 個（價格 30～300 元），`GemPackCard` 的圖依方案大小對應；`ShopPage` 恢復兩個分頁（網址 `tab` 參數決定，預設 outfit），`WalletBar` 傳入 `onAddGems` 切到購買鹹酥雞分頁；移除假付款說明文字。驗證方式：Vitest「AC-SHOP-10 gem tab shows five packs」顯示五種方案各有價格與「購買」；按鹹酥雞旁的「+」進入購買鹹酥雞分頁；分頁可用鍵盤切換且有正確的 `aria-selected`（NFR-COM-06）
- [ ] 4.2 [after: 3.2, 4.1] 實作「前端以隱藏表單導向綠界」：`ShopApi.buyGems({ gems })` 呼叫 `POST /gem-orders`、新增 `ShopApi.getGemOrder(id)`（`api.http.ts`、`api.sample.ts` 同步）；`useBuyGems` 成功後以 `submitPaymentForm(action, fields)` 建立隱藏表單 POST 到綠界；建立失敗時確認視窗以一般用語說明並可重試（NFR-COM-08）。驗證方式：Vitest 以 `vi.spyOn(shopApi, 'buyGems')` 確認送出的表單 `action`、`method=post` 與所有 hidden 欄位；失敗時顯示錯誤且不送出表單；`src/features/character/api.http.test.ts` 涵蓋兩個新方法
- [ ] 4.3 [after: 1.1, 3.4, 4.2] 本機透過 Cloudflare Tunnel 以綠界測試環境實測（使用者先設定好環境變數）：信用卡付款完成時瀏覽器 POST 到 `OrderResultURL` 並帶 `CustomField1`、付款頁按返回會回到 `ClientBackURL`、付款結果通知送到本機函式且欄位與 issue #216 的查證結果一致、通知通過檢查碼驗證並入帳；用綠界測試後台的模擬付款重送通知，確認只入帳一次。驗證方式：把結果記在本 change 的 design.md「Risks / Trade-offs」下方；與「返回商店的網址與結果區分」不符時先更新 design，再做 4.4
- [ ] 4.4 [after: 4.3] 實作 Processing state while the notification is pending 與付款結果顯示（新增 `useGemOrder`）：網址 `result=back` 顯示未完成付款；`result=done` 依訂單狀態顯示成功（並重新取得餘額）、付款失敗，或「處理中」並每 1 秒重查、30 秒後停止重查保留「處理中」；訊息使用 `role="status"`／`role="alert"`。驗證方式：Vitest「AC-SHOP-12 canceled payment does not credit gems」（顯示未完成付款、餘額 12 不變）、「AC-SHOP-18 notification arrives after return」（先 pending 顯示處理中且無失敗字樣，改 paid 後餘額更新）、「AC-SHOP-11 completed payment credits gems」畫面部分（返回後顯示 42）

## 5. 整合確認

- [ ] 5.1 [after: 4.4] Credit gems only from a confirmed payment 的雲端確認：在雲端開發專案設定綠界測試環境的 `ECPAY_*`（由使用者設定，不設 `ECPAY_CALLBACK_BASE_URL`）後，手動走一次信用卡付款成功（餘額 +30、流水 +30）與一次付款頁取消（餘額不變、顯示未完成付款）。驗證方式：把操作與結果記在 PR 說明
- [ ] 5.2 [after: 5.1] 完成前檢查：`npm run lint`、`npm run format:check`、`npm run typecheck`、`npm test`、`npm run test:db` 全部通過；確認日誌沒有記錄付款資料（NFR-COM-03）、HashKey 與 HashIV 只來自環境變數（NFR-SHOP-04）、訂單時間不在畫面顯示所以不涉及時區換算（NFR-COM-10）；PR 說明寫明 `cloudflared` 的用途與注意事項（只在本機測試時用、網址公開、測完關閉）。驗證方式：指令輸出、`git grep` HashKey 結果與 PR 說明
