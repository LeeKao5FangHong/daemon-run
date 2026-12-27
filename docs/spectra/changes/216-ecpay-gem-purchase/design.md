## Context

- 規格：`docs/specs/07-character/shop.md`「購買鹹酥雞」與「幣與交易規則」、README.md 的 GemOrder 資料模型；需求來源 issue #216（含 2026-12-23 綠界文件查證結果）。
- 現況（dev，PR #200 之後）：
  - `public.wallets`、`public.wallet_ledger`（reason 已有 `gem_purchase`）、`internal.lock_wallet` 已存在；`GET /api/v1/wallet` 已上線，前端 `api.http.ts` 已接。
  - 前端 `ShopPage` 固定只顯示「購買服飾」分頁（`tab` 寫死為 `outfit`），`WalletBar` 的 `onAddGems` 沒傳；`ShopGemTab` 仍是舊的四種方案（3／5／15／30 個）與假付款；`api.http.ts` 的 `buyGems` 直接 reject `not_available`。
  - API 的 `csrfGuard` 套在所有路由，非 GET 請求沒帶 `X-Requested-With: daemon-run` 也沒 Bearer 時回 `csrf_rejected`，綠界伺服器送的通知會被擋下。
  - 前端經 Vercel 轉發 `/api/:path*` 到 `https://<ref>.supabase.co/functions/v1/api/:path*`，函式收到的路徑是 `/api/v1/...`。
- 綠界限制：付款頁必須由瀏覽器以表單 POST（`application/x-www-form-urlencoded`）導轉；`MerchantTradeNo` 最多 20 碼英數且不可重複；通知只送 80／443 port，要回純文字 `1|OK`，回錯會在 5～15 分鐘後重送，當天共四次。

## Goals / Non-Goals

**Goals:**

- 使用者在商店選方案、用信用卡在綠界付款，付款成功後由綠界通知入帳，回到商店看到新餘額（AC-SHOP-10～13、16～18）。
- 只有通過檢查碼、金額、`RtnCode`、模擬付款檢查的通知才入帳；重送只入帳一次。
- HashKey、HashIV 只在後端環境變數；卡號只在綠界端輸入。

**Non-Goals:**

- ATM、超商代碼、超商條碼與取號通知、逾期取消（FR-SHOP-16 其餘三種、FR-SHOP-17、18、AC-SHOP-19～21）：在 #232。
- 鹹酥雞兌換荷包蛋（FR-COIN-09）、兌換入口與荷包蛋旁的「+」。
- 確認視窗的「前往儲值」（FR-COIN-18、AC-SHOP-07、AC-COIN-33）：規格寫「儲值與兌換上線前只顯示差額」，只上線儲值時怎麼做沒寫，列為待確認。
- 退款自動化（在綠界廠商後台人工處理；狀態保留 `refunded`，本 change 不寫入）。
- 交易紀錄頁、儲值退款（FR-SHOP-13，待決定）；每日對帳（NFR-SHOP-01 的對帳部分）。
- 收到通知後再呼叫綠界「查詢訂單」驗證、補單排程。

## Decisions

### 鹹酥雞訂單資料表與綠界訂單編號

新增 `public.gem_orders`，欄位照 README.md 的 GemOrder：`id uuid`、`user_id`、`gems`（check in 30, 50, 100, 150, 300）、`amount_twd`（check = gems）、`provider`（check = `'ecpay'`）、`provider_order_id text unique not null`（check `^[A-Za-z0-9]{1,20}$`）、`provider_trade_no text unique`、`status`（pending／paid／failed／canceled／refunded，預設 pending）、`payment_type text`、`payment_info jsonb`、`expires_at timestamptz`、`created_at`、`paid_at`。`payment_info`、`expires_at` 本 change 不寫入，保留給 #232。

`provider_order_id` 格式：`DR` + UTC 時間 `yyMMddHHmmss`（12 碼）+ 6 碼大寫十六進位隨機碼（取自 UUID），共 20 碼。由 `create_gem_order` 在資料庫內產生，撞到 unique 時重新產生，最多 3 次（實作時改在資料庫產生，api 函式不必處理重試）。

替代方案：直接把 UUID 去掉連字號（32 碼）送綠界 → 超過 20 碼，不可行；用流水號 → 需要額外 sequence，且容易被猜到下單量。

### 入帳在資料庫函式內單一交易完成

新增兩個只給 service role 呼叫的函式（照既有 `purchase_character_item` 的寫法：`search_path = ''`，revoke public／anon／authenticated、只 grant 給 service_role；service role 本來就略過列級權限，所以不用 `security definer`）：

- `public.create_gem_order(p_user_id uuid, p_gems integer) returns public.gem_orders`：金額由 `p_gems` 算（1 元 = 1 個），方案不在五種內丟錯，並產生 `provider_order_id`。
- `public.settle_gem_order(p_provider_order_id text, p_trade_no text, p_trade_amt integer, p_is_success boolean, p_payment_type text) returns jsonb`：`select ... for update` 鎖訂單後：
  - 找不到訂單 → `{ "result": "not_found" }`
  - 訂單已是 paid → `{ "result": "duplicate" }`，不動餘額（AC-SHOP-13）
  - 訂單已是 canceled 或 refunded → `{ "result": "ignored" }`，不動餘額
  - `p_trade_amt <> amount_twd` → `{ "result": "amount_mismatch" }`，訂單不變（AC-SHOP-17）
  - `p_is_success` 為 false 且訂單為 pending → 改為 failed，`{ "result": "failed" }`（之後同一訂單又收到成功通知時照常入帳）
  - 其餘 → 訂單改 paid、存 `provider_trade_no`、`payment_type`、`paid_at`；`internal.lock_wallet` 後 `gem_balance + gems`；寫一筆 `wallet_ledger`（currency `gem`、reason `gem_purchase`、ref_id 訂單 id、balance_after）；`{ "result": "paid" }`

去重靠「鎖訂單列 + 狀態檢查」，`provider_trade_no` 的 unique 是第二道防線（同一筆綠界交易不會對到兩張訂單）。

替代方案：在 Edge Function 裡分多次呼叫 Supabase 更新 → 不是同一個交易，併發重送可能重複入帳，不採用。

### 綠界模組：檢查碼與付款參數

新增 `supabase/functions/_shared/ecpay.ts`，不依賴 Hono，方便單元測試：

- `ecpayConfigOf(env)`：讀 `ECPAY_MERCHANT_ID`、`ECPAY_HASH_KEY`、`ECPAY_HASH_IV`、`ECPAY_ENV`（`stage` 或 `production`，其他值或缺任一項回 `undefined`），以及選填的 `ECPAY_CALLBACK_BASE_URL`（見「本機以 Cloudflare Tunnel 測試綠界」；有設定但不是 https 網址時也回 `undefined`）。付款網址依 `ECPAY_ENV` 選 `https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5` 或 `https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5`。
- `computeCheckMacValue(params, hashKey, hashIV)`：排除 `CheckMacValue`，參數名稱不分大小寫 A→Z 排序，`&` 串接，前加 `HashKey=`、後加 `&HashIV=`，URL encode 後依綠界轉換表把 `%2d %5f %2e %21 %2a %28 %29` 還原、空白為 `+`，轉小寫，SHA-256，轉大寫。
- `verifyCheckMacValue(params, config)`：重算後以固定時間比較（雙方轉大寫）。
- `buildCheckoutFields(order, config, urls)`：`MerchantID`、`MerchantTradeNo`、`MerchantTradeDate`（台灣時間 `yyyy/MM/dd HH:mm:ss`）、`PaymentType=aio`、`TotalAmount`、`TradeDesc`、`ItemName`（例如「鹹酥雞 30 個」，不含 `;`、`|`、反引號等會被綠界 CDN 擋下的字元）、`ReturnURL`、`OrderResultURL`、`ClientBackURL`、`ChoosePayment=Credit`、`EncryptType=1`、`CustomField1`（訂單 id），最後加上 `CheckMacValue`。

### 綠界端點排除 CSRF 檢查並改用表單解析

`/api/v1/payments/ecpay/notify` 與 `/api/v1/payments/ecpay/return` 由綠界伺服器或瀏覽器跨站 POST，不帶 `X-Requested-With`。`csrfGuard` 對這兩個固定路徑放行；兩者不用 session，以檢查碼取代身分驗證。其他路由的 CSRF 行為不變。

請求本文用 `c.req.parseBody()` 解析表單，只取字串欄位。

### 付款結果通知回應

`gemOrderWebhook`（`POST /payments/ecpay/notify`）：

- 檢查碼錯 → HTTP 400、純文字 `0|CheckMacValue Error`，不呼叫資料庫（AC-SHOP-16；綠界會重送，但每次都會被擋）。
- `MerchantID` 與設定不符 → 同上回失敗。
- `SimulatePaid=1` 且 `ECPAY_ENV=production` → 不入帳，回 `1|OK`。測試環境的模擬付款照常入帳，方便在綠界測試後台驗證流程。
- 其他情況呼叫 `settle_gem_order`（`p_is_success` = `RtnCode === '1'`），不論結果是 paid、duplicate、amount_mismatch、failed、not_found 都回 `1|OK`：這些情況重送也不會改變結果。amount_mismatch 與 not_found 用 `console.error` 只記訂單編號與原因，供人工對帳（不記卡號等付款資料，NFR-COM-03）。
- 回應 `Content-Type: text/plain`，本文恰為 `1|OK`。

### 返回商店的網址與結果區分

綠界的付款頁取消與付款完成都不一定有通知，回到商店時訂單可能都還是 pending，所以用「從哪個網址回來」區分：

- `ClientBackURL` = `${APP_URL}/shop?tab=gem&order=<訂單 id>&result=back`：綠界只在付款完成頁、取號完成頁與簡訊 OTP 驗證失敗頁顯示「返回商店」，付款頁本身沒有取消按鈕（[產生訂單](https://developers.ecpay.com.tw/2862/)）。信用卡付款完成時以 `OrderResultURL` 為主，所以實際上只有 OTP 驗證失敗會走到這裡 → 顯示「未完成付款」。
- `OrderResultURL` = `<回呼前綴>/v1/payments/ecpay/return`：付款流程結束後綠界讓瀏覽器 POST 到這裡。後端驗檢查碼後以 303 轉到 `${APP_URL}/shop?tab=gem&order=<CustomField1>&result=done`；檢查碼錯或欄位缺少時轉到 `${APP_URL}/shop?tab=gem`（不帶訂單）。這個端點不改訂單狀態，入帳只看通知。
- `ReturnURL` = `<回呼前綴>/v1/payments/ecpay/notify`。

`<回呼前綴>` 是外部能連到 api 函式 `/api` 的公開網址：有設定 `ECPAY_CALLBACK_BASE_URL` 時用它，否則用 `${SUPABASE_URL}/functions/v1/api`。雲端不設定，直接打 Supabase、不經 Vercel 轉發（綠界要求填主機網址而非 CDN）；本機設定為 tunnel 網址（見下一節）。

取消是使用者在綠界頁按瀏覽器的上一頁（或關掉分頁），回到商店時網址沒有 `result`，綠界也不送通知。所以前端送出付款表單前，把訂單 id 存進 `sessionStorage`（key `gemOrder:pending`）；購買鹹酥雞分頁載入、或 `pageshow` 事件（含從瀏覽器快取還原）時，網址沒有 `order` 就讀這個 id 當作「上一頁回來」：訂單仍 pending → 「未完成付款」；已 paid／failed → 照下面的結果顯示。讀過就刪除，網址有 `order` 時也刪除。`pageshow` 是從快取還原時一併重設購買狀態，避免確認視窗停在「處理中」。

前端看到 `result=done` 時以 `GET /gem-orders/{id}` 的狀態為準：paid → 成功並更新餘額；failed → 付款失敗；pending → 「處理中」並每 1 秒重查，30 秒後仍 pending 就停止重查、保留「處理中」並提示稍後再查看。

結果一律用彈窗（共用 `Dialog`，寫在 `ShopGemTab` 內，不新增功能元件）：購買完成（+N 個、目前共 M 個）、處理中（轉為購買完成時同一個彈窗換內容）、付款失敗（沒有扣款，可重新購買）、未完成付款。彈窗以 `role="dialog"` 呈現，處理中用 `aria-live` 讓輔助技術讀到狀態變化。按「確定」關閉並移除網址的 `order`、`result`，重新整理不再跳出。

替代方案：只用 `ClientBackURL` → 付款成功後使用者要自己按返回，且無法區分取消與完成，不採用。
替代方案：用網址參數區分取消（例如把 `ClientBackURL` 當取消網址）→ 綠界付款頁沒有返回按鈕，做不到，改用 `sessionStorage`。

### 購買通知寫在入帳函式內

`settle_gem_order` 在 paid 時、以及 pending 改為 failed 時（`found` 為真），在同一個交易 `insert` 一則 `notifications`（type `gem_purchase`、channels `{in_app}`、link `/shop?tab=gem`）。重送的成功通知在前面就回 duplicate，重送的失敗通知不會再讓 pending 變 failed，所以不會重複發。不經過 `createNotification`：它會套用使用者的開關與「同類型 24 小時一則」，這一類兩者都不適用（FR-NOTI-12）。另一個 migration 把 `notifications_type_check` 換成包含 `gem_purchase` 的版本並 `create or replace` 這個函式。通知設定 API 讀取與儲存時把 `gem_purchase` 固定為 `{ enabled: true, channels: ['in_app'] }`，設定頁顯示鎖定的一列。

替代方案：在 TypeScript 的通知端點依 rpc 結果呼叫 `createNotification` → 入帳與通知不在同一個交易，函式中途失敗會有入帳沒通知；也要另外處理 24 小時限制的例外，不採用。

### 本機以 Cloudflare Tunnel 測試綠界

綠界的通知只送 80／443 port 的公開網址，本機的 `127.0.0.1:54321`、`localhost:5173` 都收不到，而且帶 port 的返回網址可能被綠界拒絕。本機開發改用 Cloudflare 的 quick tunnel（`cloudflared`，不需要 Cloudflare 帳號），把 Vite 開發伺服器開成一個公開的 HTTPS 網址：

```
瀏覽器 / 綠界 ──HTTPS──▶ https://<隨機>.trycloudflare.com ──▶ cloudflared ──▶ Vite (localhost:5173)
                                                                            ├─ 前端頁面
                                                                            └─ /api/* ──API_PROXY_TARGET──▶ 本機 Supabase 的 api 函式
```

- 只開一條 tunnel 指向 Vite（指令見本節最後的兩種執行方式）。前端、返回網址、通知都走同一個網址，和正式環境「前端與 `/api` 同源」一致，登入 Cookie 也在同一個網域。
- `API_PROXY_TARGET` 指向本機 Supabase（`http://127.0.0.1:54321`），這樣綠界的通知會打到本機正在開發的函式，而不是雲端已部署的版本。
- `vite.config.ts` 的 `server.allowedHosts` 加上 `.trycloudflare.com`：Vite 預設擋下 Host 不是 localhost 的請求，不加的話 tunnel 進來的請求會被拒。這個設定只影響開發伺服器，不影響打包結果。
- 本機函式的環境變數：`APP_URL` = tunnel 網址；`ECPAY_CALLBACK_BASE_URL` = `<tunnel 網址>/api`；`ECPAY_*` 用綠界測試環境的公開測試帳號、`ECPAY_ENV=stage`。這些都由使用者自己寫進本機的環境變數檔（AI 工具被擋，不能讀寫）。
- 使用者要從 tunnel 網址開前端並登入，不能從 `localhost:5173`，否則返回商店時是另一個網域，沒有登入 Cookie。
- quick tunnel 每次啟動網址都不同：要更新 `APP_URL`、`ECPAY_CALLBACK_BASE_URL` 並重啟 `supabase functions serve`。只在測試綠界時開啟，測完關掉。
- `cloudflared` 是開發工具，不是 npm 套件，不加進 `package.json`。兩種執行方式擇一，由使用者自行準備：
  - 直接安裝：Windows 用 `winget install --id Cloudflare.cloudflared`，執行 `cloudflared tunnel --url http://localhost:5173`。
  - Docker（Docker Desktop）：`docker run --rm --name ecpay-tunnel cloudflare/cloudflared:<固定版本> tunnel --no-autoupdate --url http://host.docker.internal:5173`。容器裡的 `localhost` 是容器自己，所以改連 `host.docker.internal`；映像檔版本寫死，不用 `latest`；tunnel 網址看容器輸出或 `docker logs ecpay-tunnel`。若 tunnel 網址回 502 或 cloudflared 記錄連不到 Vite，改用 `npm run dev -- --host` 啟動 Vite（會讓同一區網也能連，只在測試時用）。Vite 的 `/api` 轉發、`allowedHosts`、環境變數都和直接安裝相同。
- 安裝與測試步驟（兩種方式都列）寫進 `supabase/README.md` 的「本機測試綠界付款」一節（和「在本機測試 PR」放在一起），PR 說明也要寫用途與注意事項。

替代方案：
- 只 tunnel 本機 Supabase（54321）、前端留在 `localhost:5173` → 返回網址帶 port，可能被綠界拒絕，而且前端與 API 不同源，不採用。
- 只在雲端開發專案測 → 每改一次都要部署才能測通知，開發太慢；保留為最後的整合確認（task 5.1）。
- 具名 tunnel（固定網址）→ 需要 Cloudflare 帳號與自己的網域，目前沒有，不採用。

### 鹹酥雞訂單 API

- `POST /api/v1/gem-orders`（需登入、CSRF）：body `{ gems }`（30／50／100／150／300）→ 201 `{ orderId, action, fields }`，`action` 為綠界付款網址，`fields` 為字串對字串的表單欄位。綠界設定或 `APP_URL` 缺少時回 503 `payment_unavailable`。
- `GET /api/v1/gem-orders/{id}`（需登入）：`{ id, gems, amountTwd, status, createdAt, paidAt }`；他人或不存在的訂單回 404（NFR-COM-02）。讀取用使用者的 client，靠 `gem_orders: read own` 列級權限。

schema 放在 `src/types/api/character.ts`，與前端共用。`errors.ts` 新增 `payment_unavailable: 503`。

### 前端以隱藏表單導向綠界

`ShopApi.buyGems({ gems })` 改為呼叫 `POST /gem-orders`，回傳 `{ orderId, action, fields }`；新增 `ShopApi.getGemOrder(id)`。`useBuyGems` 成功後呼叫 `submitPaymentForm(action, fields)`：建立 `<form method="post" action=...>`、逐欄加 hidden input、加入 document 後 `submit()`。不用 iframe。

新增 Hook `useGemOrder(orderId)`（元件表沒有，理由：返回後要輪詢訂單狀態，與 `useWallet` 分開才能獨立控制重查間隔），用 TanStack Query 的 `refetchInterval`，狀態變 paid 時 invalidate `characterKeys.wallet`。

`ShopPage` 恢復兩個分頁：分頁由網址 `tab` 參數決定（預設 outfit），`WalletBar` 傳入 `onAddGems` 切到 gem 分頁。`ShopGemTab` 讀 `order`、`result` 以彈窗顯示結果（見「返回商店的網址與結果區分」）；入帳後等重新取得的餘額回來才顯示購買完成，之前維持處理中，避免顯示舊餘額。按確定或切換分頁時移除網址上的 `order`、`result`。`GEM_PACKS` 與 `GemPack` 改為五種方案；`GemPackCard` 的圖依方案大小對應。

## Implementation Contract

**Behavior**

- 商店有「購買服飾」「購買鹹酥雞」兩個分頁；鹹酥雞餘額旁有「+」切到購買鹹酥雞分頁。
- 購買鹹酥雞分頁顯示 30、50、100、150、300 個五種方案，價格 30～300 元；按購買、確認後，瀏覽器以表單 POST 前往綠界信用卡付款頁。
- 付款完成回到商店：彈窗顯示購買完成與新餘額；通知未到時彈窗顯示「處理中」並自動更新為購買完成；付款失敗時彈窗說明沒有扣款並可重新購買。在綠界頁按瀏覽器上一頁回來：彈窗顯示未完成付款，餘額不變。
- 付款成功入帳與付款失敗各在通知中心留一則，點擊前往購買鹹酥雞分頁；重送不重複；通知設定裡這一類固定開啟。
- 綠界通知：通過驗證且成功的訂單只入帳一次；不入帳的情況照「付款結果通知回應」。

**Interface / data shape**

- 資料表 `public.gem_orders` 與函式 `public.create_gem_order`、`public.settle_gem_order`（簽章見上）。
- API：`POST /api/v1/gem-orders`、`GET /api/v1/gem-orders/{id}`、`POST /api/v1/payments/ecpay/notify`（回 `text/plain`）、`POST /api/v1/payments/ecpay/return`（303）。四個都寫進 OpenAPI 文件。
- 前端：`ShopApi.buyGems(input: { gems: GemPack }) → { orderId, action, fields }`、`ShopApi.getGemOrder(id) → GemOrder`；`GemPack = 30 | 50 | 100 | 150 | 300`。
- 環境變數：`ECPAY_MERCHANT_ID`、`ECPAY_HASH_KEY`、`ECPAY_HASH_IV`、`ECPAY_ENV`；選填 `ECPAY_CALLBACK_BASE_URL`（必須是 https 網址，預設 `${SUPABASE_URL}/functions/v1/api`）。
- 開發伺服器：`vite.config.ts` 的 `server.allowedHosts` 包含 `.trycloudflare.com`。

**Failure modes**

- 綠界設定缺少：建立訂單回 503 `payment_unavailable`，前端以一般用語說明並可重試（NFR-COM-08）。
- 建立訂單失敗（網路、500）：確認視窗顯示失敗訊息，可重試，不導向綠界。
- 通知檢查碼錯：400 `0|CheckMacValue Error`；其他不入帳的情況：`1|OK` 並記錄原因（不含付款資料）。

**Acceptance criteria**

- `supabase/functions/_shared/ecpay.test.ts`：檢查碼用綠界文件的範例值得到相同結果；轉換表字元；驗證失敗與大小寫。
- `supabase/tests/gemOrders.test.ts`（`npm run test:db`）：AC-SHOP-11、13、16、17 與 RtnCode 不是 1、正式環境模擬付款、他人訂單 404。
- 前端 Vitest：AC-SHOP-10、12、18 與成功返回（AC-SHOP-11 的畫面部分）；AC-NOTI-18 設定頁鎖定。
- `supabase/tests/gemOrders.test.ts`：AC-NOTI-15、16、17；`supabase/tests/profileAndNotifications.test.ts`：AC-NOTI-18 儲存後仍為開啟。
- 本機透過 Cloudflare Tunnel 以綠界測試環境走一次信用卡付款成功、取消與通知重送（手動）；雲端開發專案再走一次付款與取消（手動）。
- `npm run lint`、`npm run format:check`、`npm run typecheck` 通過。

**Scope boundaries**

- In scope：信用卡付款、訂單、通知、返回、結果彈窗、通知中心的購買通知、商店分頁與「+」、五種方案；本機 tunnel 測試需要的 `allowedHosts`、`ECPAY_CALLBACK_BASE_URL` 與文件。
- Out of scope：把 `cloudflared` 加進 npm 指令或自動化腳本、具名 tunnel。
- Out of scope：見 Non-Goals。

## Risks / Trade-offs

- [綠界的 `OrderResultURL`／`ClientBackURL` 實際行為與文件理解不同（例如取消時不帶回、或付款失敗時不 POST）] → 後端端點與導向付款頁完成後，先在本機透過 tunnel 實測（task 4.3），不符就回來修改這段 design，再做前端的結果顯示。
- [檢查碼的 URL encode 與綠界不一致導致所有通知被擋] → 用綠界文件的範例值寫單元測試；本機 tunnel 實測時看 `supabase functions serve` 的記錄。
- [quick tunnel 開著時，本機開發伺服器任何人拿到網址都能連] → 網址是隨機的，只在測試時開、測完關；本機資料庫只有測試資料。
- [trycloudflare.com 被綠界或公司網路擋下] → 改在雲端開發專案測（task 5.1 的做法）。
- [使用者在付款頁關掉分頁，訂單永遠 pending] → 不影響餘額；規格沒有 pending 訂單的清理規則，列為待確認。
- [Facebook、LINE 等 iOS 內建瀏覽器可能無法 POST 表單] → 本 change 不處理，列為待確認。
- [使用者在另一個分頁開商店，`sessionStorage` 沒有剛送出的訂單] → 不顯示未完成付款，只少一則說明；餘額正確，付款成功或失敗仍會留通知。

### 本機實測結果（task 4.3，2026-12-26，綠界測試環境、Cloudflare quick tunnel）

- 信用卡付款成功：瀏覽器經 `OrderResultURL` 303 回到 `/shop?tab=gem&order=<id>&result=done`；通知送到本機函式並通過檢查碼，鹹酥雞 +30，`wallet_ledger` 一筆。兩筆 30 個的訂單各入帳一次。
- 取消：綠界付款頁沒有「返回商店」按鈕，與原本的 design 不同（已改上面「返回商店的網址與結果區分」）。按瀏覽器上一頁回到商店，畫面正常、確認視窗沒有卡住，50 個的訂單維持 pending、未入帳。
- 通知重送：每筆已付款訂單在 `wallet_ledger` 都只有一筆；資料庫測試另涵蓋同一通知送兩次。

### 本機實測結果（tasks 4.4～4.6，2026-12-27，同上環境）

- 付款成功：回到商店跳出「購買完成」彈窗；訂單 paid、`wallet_ledger` 一筆；通知中心多一則「購買鹹酥雞完成／已購買 30 個鹹酥雞，目前共 90 個」，連結 `/shop?tab=gem`、通道 `in_app`。
- 付款失敗：一筆訂單由綠界回報失敗，彈窗顯示付款失敗；訂單 failed、未入帳；通知中心多一則「鹹酥雞付款失敗」。
- 按上一頁取消：跳出「未完成付款」彈窗；訂單維持 pending、未入帳、沒有通知。
- quick tunnel 網址失效後要重開 tunnel，並更新 `APP_URL`、`ECPAY_CALLBACK_BASE_URL` 再重啟函式（serve 偵測到檔案變更的自動重載不會重讀 env 檔）；在舊網址期間建立的訂單會一直是 pending，因為綠界的通知送不到。

### 雲端實測結果（task 5.1，2026-12-27，驗證用專案 verify、綠界測試環境）

- 設定：verify 推送 `20261224030000`（#263 修正後的版本）與這個 change 的兩個 migration，部署 `api`；secrets 設 `ECPAY_*` 與 `APP_URL=http://localhost:5173`，不設 `ECPAY_CALLBACK_BASE_URL`；前端 `npm run dev -- --mode verify`。
- 付款成功：綠界的付款結果通知直接送到 verify 函式（`POST /payments/ecpay/notify` 200），瀏覽器經 `/payments/ecpay/return` 303 回到商店，跳出「購買完成」彈窗、餘額增加，通知中心有購買完成的通知。
- 按上一頁取消：回到商店跳出「未完成付款」彈窗；之後只有查詢訂單，沒有付款結果通知。
- 第一次付款在綠界頁顯示 `10200073 CheckMacValue Error`：verify 的 `ECPAY_HASH_KEY`／`ECPAY_HASH_IV` 設錯，重新設定後正常。設定後要重新建立訂單，舊訂單的檢查碼是用舊值算的。
- `APP_URL` 用 `http://localhost` 時綠界照常接受（返回網址由瀏覽器開啟）。

## Migration Plan

1. 新增 migration（`gem_orders` 與兩個函式）。
2. 部署前由使用者在雲端開發專案設定 `ECPAY_*` 環境變數（綠界測試環境的公開測試帳號），`supabase secrets set`。
3. 部署 api 函式與前端。回復方式：前端把 `ShopPage` 分頁改回只有購買服飾即可關閉入口；資料表保留。

## Open Questions

- `docs/specs/07-character/shop.md` 的 front matter `covers` 仍為 FR-SHOP-01..14、AC-SHOP-01..15，沒包含 #219 新增的 FR-SHOP-15～18、AC-SHOP-16～21；需另開 docs PR 更新。
- 只上線儲值、尚未上線兌換時，荷包蛋不足的確認視窗是否顯示「前往儲值」（FR-COIN-18、AC-SHOP-07、AC-COIN-33）。
- 刪除帳號時的鹹酥雞警告（FR-COIN-19）在鹹酥雞能購買後就會觸發，誰負責、何時做。
- 一直沒有付款的 pending 訂單要不要在一段時間後改為 canceled（規格只對非即時付款寫了逾期規則）。
- iOS 內建瀏覽器無法 POST 表單時是否要提示改用 Safari。
