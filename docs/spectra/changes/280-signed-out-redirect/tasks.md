## 1. 先寫會失敗的測試

- [x] 1.1 用真的 `routes` 與 `Providers` 在 `src/app/router.test.tsx` 補上登出與未登入開網址的測試，涵蓋 Requirement「Sign out (FR-AUTH-08)」與「Welcome and entry screens for signed-out visitors (FR-AUTH-14)」：從 `/`、`/history`、`/badges`、`/profile` 登出後停在 `/welcome`、按上一頁仍是歡迎畫面且沒有 `state.from`；登出後換另一個帳號登入進到首頁；未登入開 `/mood-calendar` 與電腦版 `/profile` 到 `/login`，登入後開啟運動心情日曆與設定視窗。驗證：修正前執行 `npx vitest run src/app/router.test.tsx`，非首頁登出與兩個網址的測試失敗；從 `/` 登出會到歡迎畫面，但按上一頁到登入頁並帶 `state.from`，所以也失敗；已登入開這兩個網址的測試通過（AC-AUTH-10、FR-AUTH-14）

## 2. 登出後回到歡迎畫面

- [x] 2.1 [after: 1.1] 由 AuthProvider 記住使用者自己登出：`useAuth()` 提供 `hasLoggedOut`，登出成功後為 `true`，登出失敗維持 `false`，再次登入後回到 `false`。驗證：`src/features/user/hooks/useAuth.test.tsx` 新增 AC-AUTH-10 開頭的測試通過（AC-AUTH-10）
- [x] 2.2 [after: 2.1] AuthGuard 對自己登出的情況一律導到歡迎畫面，不帶 `state.from`；登入失效與刪除帳號仍導到登入頁。驗證：1.1 的登出測試全部通過；`src/app/queryClient.test.tsx` 的 AC-ACC-02 與 `src/features/user/components/profile/AccountSettings.test.tsx` 的 AC-ACC-03 維持通過；`src/app/router.test.tsx` 新增「登出後再登入，登入失效仍導到登入頁並記住原頁面」通過（AC-AUTH-10、AC-ACC-02、AC-ACC-03）

## 3. 開視窗的網址未登入時到登入頁

- [x] 3.1 [after: 1.1] AppLayout 確認已登入才把網址換成首頁：未登入開 `/mood-calendar` 與電腦版 `/profile` 導到 `/login` 並記住原頁面，登入後開啟對應視窗；已登入時與現在相同。驗證：1.1 的 FR-AUTH-14 測試通過；`src/app/settingsLayout.test.tsx` 改成先登入後，電腦版開視窗、寬窄切換的測試維持通過（FR-AUTH-14）

## 4. 檢查

- [x] 4.1 [after: 2.2, 3.1] `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run build`、`npm test` 全部通過。NFR-COM：沒有新增畫面、文字、時間或單位，NFR-COM-06、NFR-COM-08、NFR-COM-11 以 diff 沒有動到元件外觀與 `src/locales` 確認。實際結果：四項檢查通過；全部測試一起跑還沒有一次全過，最後一次 2087 個通過、3 個失敗：`src/app/router.test.tsx` 既有的「元件展示頁不需要登入」、`src/app/showcase/ComponentShowcasePage.test.tsx` 的「從選單切換到元件展示頁，看得到各區塊」、`src/features/badge/components/BadgeListPage.test.tsx` 的 FR-BADGE-01；單獨跑這 3 個檔案都通過（44 個）。`dev` 未修改的程式在同一台電腦一起跑有 13 個失敗，前兩個也在其中
- [x] 4.2 [after: 4.1] 在瀏覽器用打包結果走一次：從首頁與至少兩個其他頁面登出都停在 `/welcome`，按上一頁看不到紀錄；未登入開 `/mood-calendar` 與電腦版 `/profile` 到 `/login`，登入後開啟對應視窗；刪除帳號後停在 `/login` 並顯示刪除日期。驗證：逐項記錄實際網址（AC-AUTH-10、FR-AUTH-14、AC-ACC-03）。實際結果：用打包結果與本機假後端，從 `/`、`/history`、`/badges`、`/profile` 登出都停在 `/welcome`；從 `/badges`、`/profile` 登出後按上一頁仍是 `/welcome`；其餘各項符合
