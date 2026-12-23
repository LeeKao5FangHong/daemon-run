## 1. 安全標頭

- [x] 1.1 `vercel.json` 的所有頁面回應帶 `Strict-Transport-Security`（一年、不含子網域）、`X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY`、`Referrer-Policy: strict-origin-when-cross-origin`；驗證：以測試讀取 `vercel.json`，斷言每個標頭都存在且值正確
- [x] 1.2 `Permissions-Policy` 只開放本站使用程式實際用到的功能：`geolocation`、`screen-wake-lock`、`web-share`、`clipboard-write`（來源：程式內的 `navigator.geolocation`、`wakeLock`、`share`、`clipboard`），並關閉 `camera`、`microphone`、`usb`；驗證：測試斷言上述四項為 `(self)`、三項為 `()`
- [x] 1.3 主站回應帶 `Content-Security-Policy-Report-Only`：預設只允許同源，圖片另允許 `https://server.arcgisonline.com`（路由地圖圖磚）與 `data:`、`blob:`，樣式允許內嵌（`index.html` 與 React 的 style 屬性需要），腳本與 iframe 另允許 `https://challenges.cloudflare.com`（#215 第二部分 `215-abuse-protection` 的 Cloudflare Turnstile 機器人驗證，NFR-AUTH-07；siteverify 由後端呼叫，`connect-src` 不放行），`frame-ancestors 'none'`、`object-src 'none'`、`base-uri 'self'`、`form-action 'self'`；驗證：測試斷言 `default-src 'self'`、地圖圖磚來源、`frame-ancestors 'none'` 與 `script-src`、`frame-src` 的 Turnstile 來源都在，且標頭名稱是 Report-Only 而不是強制版本
- [x] 1.4 `/api-docs` 另有一組 `Content-Security-Policy-Report-Only`，允許 `https://cdn.jsdelivr.net` 的腳本與樣式及內嵌腳本，並加 `X-Robots-Tag: noindex`；主站的 CSP 規則排除 `/api-docs`，避免同名標頭重複套用；驗證：測試斷言兩組規則的 source 互不重疊

## 2. 爬蟲表態

- [x] 2.1 新增 `public/robots.txt`：對所有爬蟲 `Disallow: /api/` 與 `/api-docs/`，其餘頁面不限制；驗證：建置後 `dist/robots.txt` 存在且內容符合
- [x] 2.2 單頁應用程式的轉址不會吃掉 `/api/`，且 `robots.txt` 放在 `public` 由部署平台當檔案服務（與現有的圖示、音效相同）；驗證：測試斷言轉址規則不命中 `/api/v1/...`，建置後 `dist/robots.txt` 存在

## 3. 驗證與部署

- [x] 3.1 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm test`、`npm run build` 全部通過
- [ ] 3.2 已知雜訊：Zod 在載入時會探測能否使用 `new Function`，被 CSP 擋下時它自己接住並改走備用路徑，功能不受影響，但會多一筆 `script-src eval` 的違規回報；改強制前決定要接受，或在應用程式入口設定 `z.config({ jitless: true })` 跳過探測。本機用 `dist` 加 `report-uri` 驗證過歡迎、登入、註冊、忘記密碼與 `/api-docs`，只有這一種違規；登入後的頁面（含地圖圖磚）尚未驗證。PR 開出後，在 Vercel 預覽站用瀏覽器主控台確認沒有 CSP 違規回報（登入、首頁、紀錄詳情含地圖、`/api-docs` 各看一次）；違規為零時再另開 PR 把 Report-Only 改為強制。驗證：PR 描述寫明檢查了哪幾頁與結果；做不到就如實寫「未驗證」
