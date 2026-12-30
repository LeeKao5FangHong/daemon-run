## 1. 狀態碼

- [x] 1.1 `vercel.json` 只把 App 實際有的頁面轉到 `index.html`：每個路由（`/` 由檔案提供、`*` 與測試用的 `/components` 除外）都有規則，結尾多一個 `/` 也符合；不存在的網址、不存在的檔案與 `/api/` 都不符合。驗證：`src/test/vercelConfig.test.ts` 的 #281 測試先失敗再通過，並用 Vercel 的規則轉換套件核對同一批網址
- [x] 1.2 打包後 `dist/404.html` 的內容和 `dist/index.html` 相同，Vercel 才會以 404 狀態碼回應並顯示 App 的找不到頁面。驗證：執行 `npm run build` 後比對兩個檔案
- [x] 1.3 新增、改名或刪除頁面但沒有同步 `vercel.json` 時測試會失敗。驗證：暫時刪掉一條規則與多加一條規則，各確認 #281 測試失敗 [after: 1.1]

## 2. 說明文件

- [x] 2.1 組員看 `docs/conventions/` 與 `supabase/README.md`「轉發」就知道新增頁面要一起改 `vercel.json`，以及不存在的網址由 `404.html` 回應；文件不再寫「其他路徑都回傳 index.html」。驗證：逐項核對內容 [after: 1.1]

## 3. 檢查

- [x] 3.1 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run build` 與完整 `npx vitest run` 沒有新增失敗 [after: 1.1, 1.2, 1.3, 2.1]
- [x] 3.2 部署到 PR 預覽站後，不存在的網址與檔案回 404 且畫面是 App 的找不到頁面，每個頁面回 200，`/api/`、`/api-docs/index.html` 與安全標頭不變。驗證：對預覽站逐一請求並記錄狀態碼。結果：PR #282 的預覽站檢查 78 個網址都符合預期，標頭不變；例外是 `/api-docs/` 底下不存在的網址，狀態碼是 404，但 Vercel 對 `/api` 開頭的網址不用 `404.html`，回的是它自己的純文字訊息 [after: 3.1]
