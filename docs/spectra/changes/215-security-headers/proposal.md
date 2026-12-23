## Why

資安檢查（issue #215）發現網站沒有回應安全標頭，也沒有 `robots.txt`：頁面可被嵌進別人的網站做點擊劫持，瀏覽器不會強制 HTTPS，爬蟲沒有任何表態。這些都是不需要外部帳號、不改程式行為的補強，先做掉。

## What Changes

- `vercel.json` 新增回應標頭：
  - 強制套用：`Strict-Transport-Security`、`X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY`、`Referrer-Policy: strict-origin-when-cross-origin`、`Permissions-Policy`（定位只允許本站，其餘不需要的功能一律關閉）
  - `Content-Security-Policy-Report-Only`（只回報、不擋）：主站一組（腳本與 iframe 預先放行 Cloudflare Turnstile 的 `https://challenges.cloudflare.com`，供 #215 第二部分的機器人驗證使用）；`/api-docs` 另一組（Swagger UI 要載入 jsDelivr 並有內嵌腳本）
  - `/api-docs/*` 加 `X-Robots-Tag: noindex`
- 新增 `public/robots.txt`：不讓守規矩的爬蟲抓 `/api/` 與 `/api-docs/`
- 維持 `/api-docs` 公開：api-gateway 規格明寫兩者「不需登入」，這次不改

## Non-Goals

- 不做機器人驗證碼與登入後的全域 API 限流（需要決定上限與外部帳號，留在 #215 的第二組）
- 不把 CSP 直接改成強制：沒有在已部署的預覽站實際看過瀏覽器主控台前，強制套用可能讓地圖圖磚、樣式或音效載入失敗。先用只回報的模式，確認沒有違規後再改為強制
- 不改 `/api-docs` 的公開與否（規格決定）
- 不處理金流（#216）需要的 `form-action`，那個 change 要加

## Impact

- 影響檔案：`vercel.json`、`public/robots.txt`
- 部署平台假設為 Vercel（尚未確認），標頭語法依 Vercel 的 `headers` 設定
- 風險：`Permissions-Policy` 若漏掉實際用到的功能（定位、螢幕常亮）會讓該功能失效，已在任務中要求對照程式用到的瀏覽器功能
- Affected specs: none
