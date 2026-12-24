## Why

涵蓋規格：`docs/specs/07-character/shop.md`（FR-SHOP-01 的「購買鹹酥雞」分頁與「+」、FR-SHOP-07、08、10、11、15；NFR-SHOP-03、04、05；AC-SHOP-10～13、16～18）、`docs/specs/shared/nfr-common.md`（NFR-COM-01、02、03、06、08）。需求來源 issue #216。

商店的「購買鹹酥雞」目前是假付款，PR #200 上線時也把這個分頁拿掉了；金流已定為綠界全方位金流（#219），要讓使用者真的用信用卡付款，並由綠界的付款結果通知入帳。錢包與流水（`wallets`、`wallet_ledger`、`GET /wallet`）已在 #200 完成，這次沿用。

## What Changes

- 新增鹹酥雞訂單（`gem_orders`）：建立訂單時由後端決定金額（1 元 = 1 個），另產生 20 碼內的綠界訂單編號（`providerOrderId`）
- 新增 API：建立訂單並回傳導向綠界付款頁的表單參數與檢查碼；查詢本人訂單狀態（他人的訂單回 404）
- 新增綠界付款結果通知端點（`gemOrderWebhook`）：驗證檢查碼、`RtnCode`、正式環境的模擬付款與金額後，在單一交易內把訂單改為已付款、增加鹹酥雞並寫一筆流水；同一訂單重送只入帳一次；回應純文字 `1|OK`
- 新增付款完成返回端點：綠界把瀏覽器帶回時，轉回商店的購買鹹酥雞分頁並帶上訂單編號；付款頁按「返回商店」（取消）也回到同一分頁，但標示為未完成付款
- 付款方式第一版只開信用卡（`ChoosePayment=Credit`）
- 前端：商店恢復「購買鹹酥雞」分頁與鹹酥雞旁的「+」；方案改為規格的 30、50、100、150、300 個；按購買後建立訂單並以表單 POST 導向綠界；返回後依訂單狀態顯示成功、處理中、付款失敗或未完成付款，入帳後更新餘額
- **BREAKING**（僅前端內部介面）：`ShopApi.buyGems` 由「直接入帳」改為「建立訂單並回傳付款表單」，`api.sample.ts` 同步改寫

## Capabilities

### New Capabilities

- `gem-purchase`: 鹹酥雞方案、綠界付款訂單、付款結果通知的驗證與入帳、返回商店後的結果顯示

### Modified Capabilities

(none)

## Impact

- 跨模組影響：
  - 會員（帳號管理）：刪除帳號時的鹹酥雞警告（FR-COIN-19）在鹹酥雞能購買後就會觸發 → 需處理 → 不在本 change，列入 design 的待確認事項
  - 運動紀錄、紀錄查閱、紀錄編修、通知、徽章：無
- 資料庫：新增 migration（`gem_orders` 資料表、列級權限、建立訂單與入帳的函式）；沿用 `internal.lock_wallet`、`wallet_ledger`（reason `gem_purchase`）
- 後端：supabase/functions/_shared/ 新增綠界模組（檢查碼、付款參數）；supabase/functions/api/routes/ 與 services/ 新增鹹酥雞訂單與綠界通知；supabase/functions/api/session.ts 的 CSRF 檢查排除綠界的兩個端點；supabase/functions/api/deps.ts 讀綠界的環境變數
- 共用型別：src/types/api/character.ts 新增訂單的請求與回應 schema
- 前端：src/features/character/ 的 types.ts、api.ts、api.http.ts、api.sample.ts、ShopPage、ShopGemTab、GemPackCard、WalletBar 的使用方式、useBuyGems，新增查詢訂單狀態的 Hook；src/locales/zh-TW 的商店文字
- 環境變數（由使用者設定，不進 repo）：`ECPAY_MERCHANT_ID`、`ECPAY_HASH_KEY`、`ECPAY_HASH_IV`、`ECPAY_ENV`，選填 `ECPAY_CALLBACK_BASE_URL`；需要既有的 `APP_URL`
- 本機開發：vite.config.ts 的 `server.allowedHosts` 允許 `.trycloudflare.com`；docs/conventions/README.md 新增「本機測試綠界付款」
- 開發工具：Cloudflare Tunnel（`cloudflared`，使用者自行安裝或用官方 Docker 映像檔執行，不是 npm 套件），讓綠界能從公開的 HTTPS 網址連到本機
- 外部服務：綠界測試環境（payment-stage.ecpay.com.tw）；綠界通知只送 80／443 port 的公開網址，本機透過 tunnel 測試，雲端開發專案再做一次整合確認
