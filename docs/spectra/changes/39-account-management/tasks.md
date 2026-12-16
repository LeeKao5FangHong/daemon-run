## 1. API 介面與 Hook

- [x] 1.1 依「帳號 API 放在 features/user 的 accountApi」新增 `src/features/user/accountApi.ts`（介面）與 `accountApi.http.ts`：`changePassword` 送 `PUT /me/password`、`requestDeletion` 送 `POST /me/deletion` 並以 `requestDeletionResponseSchema` 驗證回應、`cancelDeletion` 送 `DELETE /me/deletion`。驗證：`accountApi.http.test.ts` 斷言方法、路徑與請求內容。
- [x] 1.2 實作 `useAccount`：`changePassword`、`requestDeletion` 成功後清除登入狀態與其他快取（同登出）、`cancelDeletion` 成功後把個人資料快取的 `deletionRequestedAt` 設為 null。驗證：`useAccount.test.tsx`。（FR-ACC-01..03）

## 2. 修改密碼

- [x] 2.1 依「修改密碼直接在表單輸入目前密碼」實作 `ChangePasswordForm`：目前密碼、新密碼、確認新密碼，新密碼用 `passwordSchema` 與 `PasswordRuleList`，新密碼不能和目前密碼相同（Open question 1，暫定）；送出中按鈕停用。驗證：`ChangePasswordForm.test.tsx` 的規則與停用測試。（NFR-ACC-01、NFR-COM-06）
- [x] 2.2 滿足 Change password with the current password (FR-ACC-01, NFR-ACC-01)：目前密碼錯誤時「目前密碼」欄顯示錯誤並以 `aria-describedby` 關聯，其他欄位保留；成功時清空表單並提示「密碼已更新」（暫定）。驗證：`AccountSettingsPage.test.tsx` 的 `AC-ACC-01 目前密碼錯誤時顯示錯誤，密碼不變`。（AC-ACC-01）

## 3. 刪除與取消刪除

- [x] 3.1 實作共用的 `ConfirmPasswordDialog`（輸入密碼、確認、取消，錯誤顯示在對話框內）與 `DeleteAccountDialog`（說明 30 天待刪除期，按「繼續」開密碼確認）。驗證：`ConfirmPasswordDialog.test.tsx`；`DeleteAccountDialog` 由 `AccountSettingsPage.test.tsx` 的開啟、繼續、取消測試涵蓋。（NFR-ACC-01）
- [x] 3.2 依「刪除帳號：先說明，再輸入密碼」串接，滿足 Request account deletion with a 30-day grace period (FR-ACC-02, NFR-ACC-01)：成功後清除登入狀態，導到 `/login` 並以 `LoginNotice` 顯示「帳號將於 M 月 D 日刪除」（依使用者時區）；密碼錯誤時對話框不關並顯示錯誤。驗證：`AccountSettingsPage.test.tsx` 的 `AC-ACC-03 輸入密碼並確認刪除後自動登出，顯示帳號將於某月某日刪除`。（AC-ACC-03）
- [x] 3.3 依「待刪除提示放在 App 版面」實作 `PendingDeletionNotice` 並放進 `AppLayout`，滿足 Cancel deletion during the grace period (FR-ACC-03)：`deletionRequestedAt` 不為 null 時顯示提示與「取消刪除」，取消後提示消失。驗證：`PendingDeletionNotice.test.tsx` 的 `AC-ACC-04 待刪除期間登入並按取消刪除後帳號恢復`。（AC-ACC-04）

## 4. 帳號設定區塊與全域未登入處理

- [x] 4.1 在設定的帳號設定區塊 `AccountSettings`（#114）加入修改密碼與「刪除帳號」，放在信箱、Google 之後、登出之前。修改密碼比照個人資料：沒按筆時只顯示停用的「密碼」那一列，按密碼列右邊的筆才展開修改密碼區域（#122 review），改好後鎖回去；第一欄未編輯時標題「密碼」、編輯時「輸入目前密碼」且滿版，「修改密碼」標題在它下方，寬度足夠時新密碼兩欄在左、密碼規則在右側、底部比確認新密碼高 6px（2026-12-15 使用者決定）。沒有設計稿，版面暫定。原本的獨立頁 `AccountSettingsPage` 拿掉（#115 規格改為區塊）。驗證：`AccountSettings.test.tsx`。
- [x] 4.2 依「未登入時全域清除登入狀態」，滿足 Other devices return to sign-in after a password change (FR-ACC-01, NFR-ACC-02)，在 `src/app/queryClient.ts`（`providers.tsx` 使用）的 `QueryCache`、`MutationCache` 加 `onError`：`ApiError` code 為 `unauthorized` 時把 `authKeys.session()` 設為 null。驗證：`queryClient.test.tsx` 的 `AC-ACC-02 其他裝置改密碼後，下次操作 API 回未登入時導回登入頁`。（AC-ACC-02、NFR-ACC-02）
- [x] 4.3 入口：#114 已把設定接到 `/profile`（受保護路由），電腦版是設定視窗，帳號設定是其中第一個區塊，不另外新增 `/account`。驗證：`AccountSettings.test.tsx` 以 `/profile` 與真的 `AuthGuard` 測試；密碼錯誤回 401（`invalid_password`）不會被登出。

## 5. 收尾檢查

- [x] 5.1 NFR-COM 檢查：寬 360 px 不破版（NFR-COM-05）；鍵盤可操作所有欄位、按鈕與對話框，焦點看得見（NFR-COM-06）；送出中與錯誤有提示（NFR-COM-08）；介面文字都在 `src/locales/zh-TW.ts`（NFR-COM-11）。驗證：截圖與自動檢查，記錄在 PR。
- [x] 5.2 AC-ACC-01..04 每條至少一個測試，名稱以 AC 編號開頭。驗證：`grep -rn "AC-ACC-0" src`。
- [x] 5.3 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test` 全部通過。
