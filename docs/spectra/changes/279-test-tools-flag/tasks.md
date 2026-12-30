## 1. 開關

- [x] 1.1 落實「用建置時的環境變數判斷，不看網址」與「開關是模組層級的布林常數」，滿足 Requirement: Frontend test tools are off unless explicitly enabled（NFR-COM-14）：`src/lib/testTools.ts` 匯出 `isTestToolsEnabled`，開發環境為 true，其他建置只有 `VITE_ENABLE_TEST_TOOLS` 為字串 `true` 時為 true。驗證：`src/lib/testTools.test.ts` 以 NFR-COM-14 開頭的測試涵蓋沒有設定、空字串、`false`、`TRUE`、`1`、`true` 與開發環境，先失敗再通過

## 2. 套用到測試功能

- [x] 2.1 首頁滿足 Requirement: Disabled test tools are neither visible nor reachable by URL（NFR-COM-14），並落實「電腦版捷徑留空一格」：開關關閉時手機版與電腦版的首頁都沒有「測試」鈕，其他捷徑照常顯示。驗證：`src/app/home/HomePage.test.tsx` 新增 NFR-COM-14 測試（手機、電腦各一），既有的測試鈕測試仍通過 [after: 1.1]
- [x] 2.2 計時畫面在開關關閉時沒有「測試時段」與「測試：＋10 分鐘」鈕，開啟時照舊（NFR-COM-14）。驗證：`src/features/record/components/LiveRecordPage.test.tsx` 把原本「部署版也顯示」的測試改成 NFR-COM-14 關閉時不顯示，其他用到按鈕的測試仍通過 [after: 1.1]
- [x] 2.3 落實「關閉時不註冊元件展示頁的路由」（NFR-COM-14）：開關關閉時開啟 `/components` 顯示找不到頁面，開啟時不需登入就能看。驗證：`src/app/router.testTools.test.tsx` 的 NFR-COM-14 測試，以及 `src/app/router.test.tsx` 既有的元件展示頁測試 [after: 1.1]
- [x] 2.4 落實「GPX 重播併入同一個開關」，滿足 Requirement: Location source and track points（NFR-COM-14、AC-REC-19 行為不變）：開關關閉時忽略 `?replay=` 與先前記住的重播設定，改用瀏覽器定位；程式不再讀 `VITE_ENABLE_GPS_REPLAY`。驗證：`src/features/record/geo/getLocationSource.test.ts` 新增 NFR-COM-14 測試，並搜尋確認 `src` 沒有殘留舊變數名稱 [after: 1.1]
- [x] 2.5 確認後端滿足 Requirement: Test API routes exist only where explicitly enabled（NFR-COM-14），不改程式。驗證：`npx vitest run supabase/functions/api/testTools.test.ts` 通過

## 3. 說明文件

- [x] 3.1 組員看 `.env.example` 與 `supabase/README.md` 就知道兩個開關的用途、預設值、各環境該設什麼，以及正式站不可設定；README 不再寫「Vercel 不需要設定任何環境變數」。驗證：逐項核對內容，並搜尋確認文件沒有殘留 `VITE_ENABLE_GPS_REPLAY` [after: 2.4]

## 4. 檢查

- [x] 4.1 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run build` 都通過；完整 `npx vitest run` 沒有新增失敗。結果：2088 個測試中，`router.test.tsx` 與 `ComponentShowcasePage.test.tsx` 各有一個開啟元件展示頁的測試在整套一起跑時會超過 5 秒而逾時，修改前的版本也一樣，單獨執行都通過 [after: 2.1, 2.2, 2.3, 2.4, 3.1]
- [x] 4.2 在瀏覽器以實際打包結果確認 NFR-COM-14：開關關閉時 `/components` 顯示找不到頁面、首頁沒有「測試」鈕且電腦版右下角留空；開關開啟時兩者都可用。驗證：分別建置並在本機開啟（API 用假資料），記錄觀察結果。結果：兩種建置都符合；關閉時 `?replay=` 不會被記住，計時畫面沒有「測試時段」鈕 [after: 4.1]
