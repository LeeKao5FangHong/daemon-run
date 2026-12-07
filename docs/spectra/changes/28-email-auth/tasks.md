## 1. A 批：不需要表單套件的共用元件與畫面

- [ ] 1.1 依「PasswordInput 在 TextField 加上尾端按鈕」，在 `TextField` 新增選填的 `endAdornment`，並實作共用元件 `PasswordInput`：預設隱藏，按鈕切換顯示，`aria-label` 為「顯示密碼」／「隱藏密碼」，`aria-pressed` 反映狀態；文字放在 `zhTW.auth`。驗證：`PasswordInput.test.tsx` 的 `NFR-COM-06 用鍵盤切換顯示與隱藏密碼`；現有 `Field.test.tsx` 全部通過。（Fields are validated as the user types (FR-AUTH-05)，NFR-COM-06）
- [ ] 1.2 依「沿用現有 TextField 與 Button，不另建 FormField」實作 `SubmitButton`：`type="submit"`，`isSubmitting` 時停用、`aria-busy="true"`、文字改為送出中。驗證：`SubmitButton.test.tsx` 的 `NFR-COM-08 送出中時停用並標示忙碌`。（NFR-COM-08）
- [ ] 1.3 依「Toast 新增上方位置」，在 `Toast` 新增選填 `position`，預設 `bottom`。驗證：`States.test.tsx` 或新測試確認 `position="top"` 時固定在上方；現有測試全部通過。
- [ ] 1.4 在 `src/features/user/components/auth/` 實作 `AuthLayout`（置中卡片、不含頁首）與 `RegisterStepper`（兩個步驟，目前步驟 `aria-current="step"`）。驗證：`RegisterStepper.test.tsx` 的 `FR-AUTH-02 第二步標示為目前步驟`。（Create a character in registration step two (FR-AUTH-02)）
- [ ] 1.5 實作 `RegisterSuccessPage`，滿足 Email verification gates character creation (FR-AUTH-03) 與 Registration success and add to home screen (FR-AUTH-13) 的畫面部分：顯示「建立角色」按鈕，按下呼叫 `onCreateCharacter`；`isJustVerified` 時上方 toast 顯示「已驗證完成」。驗證：`RegisterSuccessPage.test.tsx` 的 `AC-AUTH-06 剛驗證完成時上方 toast 顯示「已驗證完成」`、`FR-AUTH-13 按「建立角色」進入第二步`。（AC-AUTH-06）
- [ ] 1.6 實作 `AddToHomeDialog`：標題「加到主畫面」，按鈕「立即加入」「稍後再說」分別呼叫 `onAccept`、`onDismiss`；實際安裝行為依 design.md Open Questions 8，C 批再接。驗證：`AddToHomeDialog.test.tsx` 的 `AC-AUTH-14 彈窗提供「立即加入」與「稍後再說」`。（AC-AUTH-14）
- [ ] 1.7 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test` 全部通過。

## 2. A 批：註冊第一步與登入表單（等 PR #65 合併）

- [ ] 2.1 PR #65 合併後把 `dev` 合進本分支，確認 `react-hook-form`、`zod`、`@hookform/resolvers` 與 `src/features/user/schemas.ts` 都在。驗證：`npm run typecheck` 通過。
- [ ] 2.2 依「驗證規則放在 features/user/schemas.ts」新增 `registerAccountSchema`、`loginSchema`，滿足 Fields are validated as the user types (FR-AUTH-05)：信箱格式、密碼至少 8 碼且含英文與數字、兩次密碼相同、暱稱不可空白。驗證：`schemas.test.ts` 的 `AC-AUTH-01 「abc@」信箱格式不正確`、`AC-AUTH-02 密碼 7 碼、只有英文、只有數字或兩次不同時驗證失敗`，以及 spec 的 password rules 表格每一列。（AC-AUTH-01、AC-AUTH-02）
- [ ] 2.3 依「表單只回報值，錯誤狀態由頁面傳入」實作 `RegisterAccountForm`，滿足 Register with nickname, email and password (FR-AUTH-01) 與 Registered email is reported with next steps (FR-AUTH-04)：`mode: 'onTouched'`，表單無效時「下一步」停用；`isEmailTaken` 時顯示「此信箱已註冊」與「前往登入」「換一個信箱」。驗證：`RegisterAccountForm.test.tsx` 的 `AC-AUTH-01 輸入「abc@」並離開欄位顯示錯誤且「下一步」不可按`、`AC-AUTH-02 密碼不符規則時無法進入下一步`、`AC-AUTH-03 信箱已註冊時顯示兩個按鈕，按「前往登入」呼叫 onGoToLogin`。（AC-AUTH-01、AC-AUTH-02、AC-AUTH-03，NFR-COM-06）
- [ ] 2.4 實作 `LoginForm`，滿足 Sign in with email and password (FR-AUTH-06)：`errorMessage` 顯示在表單上方並以 `role="alert"` 讀出。驗證：`LoginForm.test.tsx` 的 `AC-AUTH-08 登入失敗時顯示「信箱或密碼錯誤，請再試一次」`（錯誤密碼與不存在的信箱由 C 批的頁面測試各跑一次）。（AC-AUTH-08）
- [ ] 2.5 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test` 全部通過。

## 3. B 批：建立角色表單（等 PR #65 合併）

- [ ] 3.1 實作 `RegisterProfileForm`，滿足 Create a character in registration step two (FR-AUTH-02)：性別用 `RadioGroup`、體重用 `WeightInput`、身高用 `TextField`，驗證沿用 #30 的 schema；時區用 `getBrowserTimeZone()` 帶入送出值，畫面不顯示時區欄位。驗證：`RegisterProfileForm.test.tsx` 的 `AC-AUTH-04 未選性別、未填身高體重，或身高 300、體重 500 時「完成設定」不可按並提示範圍`、`FR-AUTH-02 送出值包含瀏覽器時區`。（AC-AUTH-04）
- [ ] 3.2 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test` 全部通過。

## 4. C 批：API、登入保護與頁面（等 PR #55 合併與 Open Questions 1–4）

- [ ] 4.1 PR #55 合併、Open Questions 1–4 有結論後，用 `/spectra-ingest` 依「依相依關係分三批實作」更新本 change 的 design 與第 4 組任務（`AuthService`、`lib/auth.http.ts`、`AuthProvider`、`useAuth`、`AuthGuard`、`RegisterPage`、`LoginPage`、`ForgotPasswordPage`、`VerifyCodePage`、`ResetPasswordPage`、`EmailVerifyBanner`、`LogoutButton`、路由）。在那之前不實作。驗證：更新後 `spectra analyze 28-email-auth` 沒有錯誤，且以下 AC 都有對應任務。
- [ ] 4.2 待 4.1 展開：Session lasts 30 days (FR-AUTH-07)、Sign out (FR-AUTH-08)、Forgot password with a 6-digit code (FR-AUTH-09)、Reset password and notify the account (FR-AUTH-10) 的前端行為。驗證：AC-AUTH-05、07、09、10、11、12、13、15、16 與 AC-AUTH-06、14 的完整流程各有測試。（AC-AUTH-05、AC-AUTH-07、AC-AUTH-09、AC-AUTH-10、AC-AUTH-11、AC-AUTH-12、AC-AUTH-13、AC-AUTH-15、AC-AUTH-16）

## 5. 收尾檢查

- [ ] 5.1 NFR-COM 檢查：寬 360 px 不破版、沒有水平捲軸（NFR-COM-05）；鍵盤可以操作所有欄位與按鈕，焦點看得見，錯誤以 `aria-describedby` 與欄位關聯（NFR-COM-06）；送出中與錯誤有提示（NFR-COM-08）；介面文字都在 `src/locales/zh-TW.ts`（NFR-COM-11）。驗證：手動在瀏覽器 DevTools 360 px 下檢查並記錄在 PR。
- [ ] 5.2 每條 AC（AC-AUTH-01..16）至少一個測試，名稱以 AC 編號開頭。驗證：`grep -rn "AC-AUTH-" src` 能找到 01 到 16。
- [ ] 5.3 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test` 全部通過。
