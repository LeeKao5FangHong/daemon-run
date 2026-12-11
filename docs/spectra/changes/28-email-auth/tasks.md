## 1. A 批：不需要表單套件的共用元件與畫面

- [x] 1.1 依「PasswordInput 在 TextField 加上尾端按鈕」，在 `TextField` 新增選填的 `endAdornment`，並實作共用元件 `PasswordInput`：預設隱藏，按鈕切換顯示，按鈕名稱固定為「顯示密碼」，`aria-pressed` 反映狀態；文字放在 `zhTW.auth`。驗證：`PasswordInput.test.tsx` 的 `NFR-COM-06 用鍵盤切換顯示與隱藏密碼`；現有 `Field.test.tsx` 全部通過。（Fields are validated as the user types (FR-AUTH-05)，NFR-COM-06）
- [x] 1.2 依「沿用現有 TextField 與 Button，不另建 FormField」實作 `SubmitButton`：`type="submit"`，`isSubmitting` 時停用、`aria-busy="true"`、文字改為送出中。驗證：`SubmitButton.test.tsx` 的 `NFR-COM-08 送出中時停用並標示忙碌`。（NFR-COM-08）
- [x] 1.3 依「Toast 新增上方位置」，在 `Toast` 新增選填 `position`，預設 `bottom`。驗證：`States.test.tsx` 確認 `position="top"` 時固定在上方；現有測試全部通過。
- [x] 1.4 在 `src/features/user/components/auth/` 實作 `AuthLayout`（置中卡片、不含頁首）與 `RegisterStepper`（兩個步驟，目前步驟 `aria-current="step"`）。驗證：`RegisterStepper.test.tsx` 的 `FR-AUTH-02 第二步標示為目前步驟`。（Create a character in registration step two (FR-AUTH-02)）
- [x] 1.5 實作 `RegisterSuccessPage`，滿足 Email verification gates character creation (FR-AUTH-03) 與 Registration success and add to home screen (FR-AUTH-13) 的畫面部分：顯示「建立角色」按鈕，按下呼叫 `onCreateCharacter`；`isJustVerified` 時上方 toast 顯示「已驗證完成」。驗證：`RegisterSuccessPage.test.tsx` 的 `AC-AUTH-06 剛驗證完成時上方 toast 顯示「已驗證完成」`、`FR-AUTH-13 按「建立角色」進入第二步`。（AC-AUTH-06）
- [x] 1.6 實作 `AddToHomeDialog`：標題「加到主畫面」，按鈕「立即加入」「稍後再說」分別呼叫 `onAccept`、`onDismiss`；實際安裝行為依 design.md Open Questions 8，C 批再接。驗證：`AddToHomeDialog.test.tsx` 的 `AC-AUTH-14 彈窗提供「立即加入」與「稍後再說」`。（AC-AUTH-14）
- [x] 1.7 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test` 全部通過。

## 2. A 批：註冊第一步與登入表單（等 PR #65 合併）

- [x] 2.1 PR #65 合併後把 `dev` 合進本分支，確認 `react-hook-form`、`zod`、`@hookform/resolvers` 與 `src/features/user/schemas.ts` 都在。驗證：`npm run typecheck` 通過。
- [x] 2.2 依「驗證規則放在 features/user/schemas.ts」新增 `registerAccountSchema`、`loginSchema`，滿足 Fields are validated as the user types (FR-AUTH-05)：信箱格式、密碼至少 8 碼且含英文與數字、兩次密碼相同、暱稱不可空白。驗證：`schemas.test.ts` 的 `AC-AUTH-01 「abc@」信箱格式不正確`、`AC-AUTH-02 密碼 7 碼、只有英文、只有數字或兩次不同時驗證失敗`，以及 spec 的 password rules 表格每一列。（AC-AUTH-01、AC-AUTH-02）
- [x] 2.3 依「表單只回報值，錯誤狀態由頁面傳入」實作 `RegisterAccountForm`，滿足 Register with nickname, email and password (FR-AUTH-01) 與 Registered email is reported with next steps (FR-AUTH-04)：`mode: 'onTouched'`，表單無效時「下一步」停用；`isEmailTaken` 時顯示「此信箱已註冊」與「前往登入」「換一個信箱」。驗證：`RegisterAccountForm.test.tsx` 的 `AC-AUTH-01 輸入「abc@」並離開欄位顯示錯誤且「下一步」不可按`、`AC-AUTH-02 密碼不符規則時無法進入下一步`、`AC-AUTH-03 信箱已註冊時顯示兩個按鈕，按「前往登入」呼叫 onGoToLogin`。（AC-AUTH-01、AC-AUTH-02、AC-AUTH-03，NFR-COM-06）
- [x] 2.4 實作 `LoginForm`，滿足 Sign in with email and password (FR-AUTH-06)：`errorMessage` 顯示在表單上方並以 `role="alert"` 讀出。驗證：`LoginForm.test.tsx` 的 `AC-AUTH-08 登入失敗時顯示「信箱或密碼錯誤，請再試一次」`（錯誤密碼與不存在的信箱由 C 批的頁面測試各跑一次）。（AC-AUTH-08）
- [x] 2.5 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test` 全部通過。

## 3. B 批：建立角色表單（等 PR #65 合併）

- [x] 3.1 實作 `RegisterProfileForm`，滿足 Create a character in registration step two (FR-AUTH-02)：性別用 `RadioGroup`、體重用 `WeightInput`、身高用 `TextField`，驗證沿用 #30 的 schema；時區用 `getBrowserTimeZone()` 帶入送出值，畫面不顯示時區欄位。驗證：`RegisterProfileForm.test.tsx` 的 `AC-AUTH-04 未選性別、未填身高體重，或身高 300、體重 500 時「完成設定」不可按並提示範圍`、`FR-AUTH-02 送出值包含瀏覽器時區`。（AC-AUTH-04）
- [x] 3.2 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test` 全部通過。

## 4. C 批之一：登入、登出與不依賴 #64 的元件（#55 已合併）

- [x] 4.1 依「AuthService 先接登入、登出與目前使用者」，在 `src/lib/auth.ts` 定義 `AuthService`（`login`、`logout`、`getCurrentUser`）並匯出 `authService`，`src/lib/auth.http.ts` 用 `apiClient` 呼叫 `/auth/login`、`/auth/logout`、`/auth/session`，回應用 `src/types/api/auth.ts` 的 schema 驗證；`getCurrentUser` 遇到 `unauthorized` 回傳 `null`。驗證：`auth.http.test.ts` 以 `vi.spyOn(apiClient, …)` 確認路徑與回傳值。（Sign in with email and password (FR-AUTH-06)）
- [x] 4.2 依「登入狀態用 Query 保存，AuthProvider 只提供介面」實作 `AuthProvider`、`useAuth`：啟動時讀取目前使用者，提供 `user`、`status`、`login`、`logout`；登出後清除所有 Query 快取。驗證：`useAuth.test.tsx` 的 `AC-AUTH-07 已有登入狀態時啟動後直接是已登入`（以 `vi.spyOn(authService, …)` 模擬）。（Session lasts 30 days (FR-AUTH-07)，AC-AUTH-07）
- [x] 4.3 實作 `AuthGuard`：未登入時導向 `/login`（記住原本要去的頁面），已登入時擋下登入頁；確認登入狀態期間顯示載入中。依「AuthGuard 先完成，等 #64 再套到既有路由」，這次只把 `/login` 加進路由，不改既有頁面。驗證：`AuthGuard.test.tsx` 的 `FR-AUTH-06 未登入時導向登入頁`、`已登入時開啟登入頁會回到首頁`。
- [x] 4.4 依「登入錯誤依錯誤代碼顯示」實作 `LoginPage`（`AuthLayout` + `LoginForm`）：成功後回到原本要去的頁面或首頁；`invalid_credentials` 顯示「信箱或密碼錯誤，請再試一次」，`account_locked` 以 toast 顯示「請 15 分鐘後再試」，其他錯誤以一般用語說明。驗證：`LoginPage.test.tsx` 的 `AC-AUTH-08 錯誤密碼與不存在的信箱都顯示同一句訊息`、`AC-AUTH-09 帳號鎖定時以 toast 顯示「請 15 分鐘後再試」`、`AC-AUTH-07 正確帳密登入後進入首頁`。（AC-AUTH-07、AC-AUTH-08、AC-AUTH-09，NFR-COM-08）
- [x] 4.5 實作 `LogoutButton`，滿足 Sign out (FR-AUTH-08)：登出後清除快取並以 `replace` 導向登入頁。驗證：`LogoutButton.test.tsx` 的 `AC-AUTH-10 登出後回到登入頁且快取的紀錄被清除`。（AC-AUTH-10）
- [x] 4.6 實作 `VerifyCodeInput`（只做畫面，API 等 #64）：6 格數字、輸入後自動跳下一格、可貼上、退格回上一格；有剩餘次數時顯示「驗證碼錯誤，請重新輸入（剩餘 N 次）」；「重新發送」60 秒內不可按並顯示剩餘秒數，按下後重新計時。驗證：`VerifyCodeInput.test.tsx` 的 `AC-AUTH-15 顯示剩餘次數`、`AC-AUTH-16 60 秒內不可按，滿 60 秒後可按並重新計時`。（AC-AUTH-15、AC-AUTH-16，NFR-COM-06）
- [x] 4.7 實作 `EmailVerifyBanner`（只做畫面）：顯示「請到信箱驗證」與重寄按鈕，重寄中停用。驗證：`EmailVerifyBanner.test.tsx` 的 `AC-AUTH-05 顯示「請到信箱驗證」提示條與重寄按鈕`。（AC-AUTH-05）
- [x] 4.8 依「設計稿與規格不一致時的處理」套用 Penpot 的文字與行為：登入標題、帳密錯誤時兩欄標紅並加 toast、重新發送改為文字連結、密碼錯誤合併為一句；新增 `PasswordRuleList` 並放進 `RegisterAccountForm`。驗證：`PasswordRuleList.test.tsx` 的 `AC-AUTH-02 密碼 7 碼且兩次不同時，標題改為「密碼尚未符合規則」並逐項標示`，以及更新後的 `LoginForm.test.tsx`、`LoginPage.test.tsx`（AC-AUTH-08）、`VerifyCodeInput.test.tsx`（AC-AUTH-16）。（AC-AUTH-02、AC-AUTH-08、AC-AUTH-16）
- [x] 4.9 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test` 全部通過。

## 5. C 批之二：註冊與忘記密碼串接（等 #64）

- [x] 5.1 #64 合併後，依「依相依關係分三批實作」用 `/spectra-ingest` 依 #64 的 API 展開本組任務：`AuthService` 加上註冊、重寄驗證信、建立角色、忘記密碼、驗證碼、重設密碼；`RegisterPage`、`ForgotPasswordPage`、`VerifyCodePage`、`ResetPasswordPage` 與路由；`AuthGuard` 套到既有路由（先在群組通知）。驗證：更新後 `spectra analyze 28-email-auth` 沒有錯誤。
- [x] 5.2 依「第 5 組依 #70 的 API 串接」，`ApiError` 新增選填 `remainingAttempts`（只從 `code_invalid` 的錯誤本文讀取）；`AuthService` 新增 `signup`、`resendSignup`、`verifyEmail`、`createProfile`、`forgotPassword`、`verifyResetCode`、`resetPassword`，`auth.http.ts` 呼叫 #70 的路徑並以 `src/types/api/` 的 schema 驗證回應。驗證：`apiError.test.ts` 確認 `code_invalid` 帶出剩餘次數、其他錯誤沒有；`auth.http.test.ts` 確認每個方法的路徑、請求本文與回傳值。（AC-AUTH-15）
- [x] 5.3 `AuthGuard` 檢查 `hasProfile` 並新增 `require="needsProfile"`；`LoginPage` 登入成功時 `hasProfile` 為 `false` 導向 `/register/profile`。驗證：`AuthGuard.test.tsx` 的 `FR-AUTH-13 已登入但未建立角色時導向建立角色`、`已建立角色時開啟建立角色頁回到首頁`；`LoginPage.test.tsx` 的 `FR-AUTH-13 未建立角色的帳號登入後進入建立角色`。（Registration success and add to home screen (FR-AUTH-13)）
- [x] 5.4 實作 `RegisterPage`，滿足 Register with nickname, email and password (FR-AUTH-01) 與 Registered email is reported with next steps (FR-AUTH-04)：`RegisterStepper` + `RegisterAccountForm` 呼叫 `signup`；`email_taken` 傳入 `isEmailTaken`；成功後顯示 `EmailVerifyBanner`，重寄呼叫 `resendSignup`。驗證：`RegisterPage.test.tsx` 的 `AC-AUTH-03 信箱已註冊時顯示兩個按鈕，按「前往登入」回到登入頁`、`AC-AUTH-05 送出後顯示「請到信箱驗證」提示條並可重寄`。（AC-AUTH-03、AC-AUTH-05）
- [x] 5.5 實作 `VerifyEmailPage`（`/register/verified`），滿足 Email verification gates character creation (FR-AUTH-03)：讀取 `token_hash` 呼叫 `verifyEmail`，成功寫入登入狀態並顯示 `RegisterSuccessPage`（`isJustVerified`），按「建立角色」進入 `/register/profile`；`verification_link_invalid` 或沒有 `token_hash` 時顯示連結已失效。驗證：`VerifyEmailPage.test.tsx` 的 `AC-AUTH-06 點擊驗證連結後顯示註冊成功與「已驗證完成」`、`驗證連結失效時提供重新註冊與前往登入`。（AC-AUTH-06）
- [x] 5.6 實作 `RegisterProfilePage`（`/register/profile`）與 `AddToHomePrompt`，滿足 Create a character in registration step two (FR-AUTH-02) 與 Registration success and add to home screen (FR-AUTH-13)：`RegisterStepper`（第二步）+ `RegisterProfileForm` 呼叫 `createProfile`，成功後更新快取的 `hasProfile` 並帶 `justRegistered` 進首頁；`AppLayout` 放 `AddToHomePrompt`。驗證：`RegisterProfilePage.test.tsx` 的 `AC-AUTH-14 完成設定後進入首頁並跳出「加到主畫面」`。（AC-AUTH-14）
- [x] 5.7 實作 `ForgotPasswordPage`、`ForgotPasswordForm` 與遮罩信箱的函式，滿足 Forgot password with a 6-digit code (FR-AUTH-09)：送出後一律進入 `/forgot-password/verify` 並帶入信箱；`LoginPage` 依設計稿 03_Login 加「忘記密碼？」與「還沒有帳號？立即註冊」連結。驗證：`ForgotPasswordPage.test.tsx` 的 `AC-AUTH-11 已註冊與未註冊的信箱都進入驗證碼畫面並顯示遮罩後的信箱`；遮罩函式的單元測試。（AC-AUTH-11）
- [x] 5.8 實作 `VerifyCodePage`：`VerifyCodeInput` 輸滿 6 碼後按「確認」呼叫 `verifyResetCode`，成功進入 `/forgot-password/reset`；`code_invalid` 顯示剩餘次數；`code_expired` 以 toast 顯示已失效並導回登入頁；重新發送呼叫 `forgotPassword` 並重新倒數；沒有信箱時回到 `/forgot-password`。驗證：`VerifyCodePage.test.tsx` 的 `AC-AUTH-12 驗證碼失效時導回登入頁`、`AC-AUTH-15 輸錯時顯示剩餘次數並遞減`、`AC-AUTH-16 滿 60 秒後重新發送並重新倒數`。（AC-AUTH-12、AC-AUTH-15、AC-AUTH-16）
- [x] 5.9 實作 `ResetPasswordPage`、`ResetPasswordForm`，滿足 Reset password and notify the account (FR-AUTH-10)：新密碼與確認密碼沿用註冊的規則與 `PasswordRuleList`；成功以 toast 顯示完成並導回登入頁；`code_expired` 同 5.8。驗證：`ResetPasswordPage.test.tsx` 的 `AC-AUTH-13 設定新密碼後顯示完成並導回登入頁`、`AC-AUTH-12 授權過期時導回登入頁`。（AC-AUTH-13、AC-AUTH-12）
- [x] 5.10 `LoginPage` 處理 `email_not_verified`：表單上方顯示「請先到信箱完成驗證」並提供重寄驗證信（design.md「第 5 組依 #70 的 API 串接」）。驗證：`LoginPage.test.tsx` 的 `FR-AUTH-03 信箱未驗證時提示到信箱驗證`。
- [x] 5.11 依「第 5 組依 #70 的 API 串接」更新路由：新增註冊與忘記密碼的路由與守門；`AppLayout` 底下除 `/components` 外包進 `AuthGuard require="signedIn"`。**改路由前先在群組通知**。驗證：既有的頁面測試全部通過（需要時補上登入狀態）；手動在瀏覽器走完註冊與忘記密碼流程。
- [x] 5.12 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test` 全部通過。
- [x] 5.13 依設計稿 01_Welcome、02_Entry 新增 `WelcomePage`（`/welcome`）與 `EntryPage`（`/welcome/entry`），未登入開啟首頁時 `AuthGuard` 導到歡迎畫面，每次都顯示（FR-AUTH-14，規格修改在 `docs/auth-spec-gaps` 分支）。驗證：`router.test.tsx` 的 `AC-AUTH-18`。

## 6. 收尾檢查

- [x] 6.1 NFR-COM 檢查：寬 360 px 不破版、沒有水平捲軸（NFR-COM-05）；鍵盤可以操作所有欄位與按鈕，焦點看得見，錯誤以 `aria-describedby` 與欄位關聯（NFR-COM-06）；送出中與錯誤有提示（NFR-COM-08）；介面文字都在 `src/locales/zh-TW.ts`（NFR-COM-11）。驗證：手動在瀏覽器 DevTools 360 px 下檢查並記錄在 PR。
- [x] 6.2 每條 AC（AC-AUTH-01..16）至少一個測試，名稱以 AC 編號開頭。驗證：`grep -rn "AC-AUTH-" src` 能找到 01 到 16。
- [x] 6.3 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test` 全部通過。
