## Why

不存在的網址會顯示 404 畫面，但伺服器回的狀態碼是 200（issue #281）。`vercel.json` 把所有不是 `/api/` 開頭的網址都轉到 `index.html`，404 畫面是瀏覽器載入程式後才判斷的。不存在的 JS、圖片也一樣拿到 200 與 `index.html` 的內容，重新部署後舊頁面載入失敗時不容易看出原因。

`docs/specs` 沒有寫頁面的 HTTP 狀態碼，使用者看到的畫面也不變，所以不建立 spec 差異。

## What Changes

- `vercel.json` 只把 App 實際有的頁面轉到 `index.html`，每個頁面一條規則，網址最後多一個 `/` 也符合
- 打包時多產生一份內容和 `index.html` 相同的 `404.html`。Vercel 找不到檔案、也沒有符合的規則時，用它回應並帶 404 狀態碼，App 載入後照樣顯示找不到頁面
- 測試比對 `src/app/router.tsx` 的路由與 `vercel.json` 的規則：新增、改名或刪除頁面但沒有同步時會失敗
- 說明文件寫明新增頁面時要一起改 `vercel.json`

## Non-Goals

- 網址格式正確但資料不存在（例如 `/history/不存在的編號`）仍回 200：靜態部署不知道資料在不在，要做到得在伺服器端查資料
- `/components` 不列入規則：它是測試功能（NFR-COM-14、#279），正式站要回 404。開放測試功能的環境仍可正常打開，只是狀態碼是 404
- 不用 Vercel 的 Middleware 或函式判斷狀態碼：多一段每次請求都要跑的程式，靜態規則就做得到
- 不設定 `trailingSlash`：它會對所有網址多一次轉址，也會影響 `/api/` 的轉發
- 不改開發伺服器與 `vite preview`：它們照舊對所有網址回 `index.html`

## Impact

- Affected specs: none
- Affected code:
  - New: (none)
  - Modified: vercel.json, vite.config.ts, src/test/vercelConfig.test.ts, docs/conventions/README.md, docs/conventions/naming-and-structure.md, supabase/README.md
  - Removed: (none)
- Compatibility: no capability-level observable behavior changes
- 跨模組影響：無
- 風險：規則漏列頁面時，那一頁直接開啟或重新整理會回 404 狀態碼，但畫面仍會正常顯示，因為 `404.html` 載入的是同一個 App
