## 涵蓋的規格

- `docs/specs/01-member/auth.md`：FR-AUTH-01..10、FR-AUTH-13、FR-AUTH-14、NFR-AUTH-02..04（前端顯示部分）、AC-AUTH-01..16、AC-AUTH-18（FR-AUTH-14、AC-AUTH-18 見 `docs/auth-spec-gaps` 分支）
- `docs/specs/01-member/README.md`：User 的 email、emailVerifiedAt、nickname、gender、heightCm、weightKg、timezone；參數「登入有效期」「忘記密碼驗證碼」三項
- `docs/specs/shared/nfr-common.md`：NFR-COM-05、06、08、11

Issue：#28

## Why

所有紀錄都綁在會員帳號下，註冊與登入是每個頁面的入口。規格已依設計稿更新（#62、PR #63），但後端 API（#21、PR #55）尚未合併，且與規格有幾處不同。本 change 涵蓋 #28 全部範圍，依相依關係分三批實作：先做不依賴 API 的畫面與共用元件，再接 #30 的共用欄位，最後在 #55 合併、規格確認後串接 API 與登入保護。

## What Changes

- **A 批（不依賴 API）**
  - 新增共用元件：`PasswordInput`（顯示／隱藏切換）、`SubmitButton`（送出中與停用狀態）。
  - 新增 `AuthLayout`、`RegisterStepper`、`RegisterSuccessPage`（含「建立角色」按鈕與「已驗證完成」toast）、`AddToHomeDialog`（「立即加入」「稍後再說」）。
  - 新增註冊第一步 `RegisterAccountForm`（暱稱、信箱、密碼、確認密碼，即時驗證）與 `LoginForm`（顯示登入失敗訊息）；驗證規則放在 `src/features/user/schemas.ts`。這兩項需要 React Hook Form 與 Zod，等 PR #65 合併到 `dev` 後實作。
- **B 批（等 PR #65 合併）**
  - 新增建立角色 `RegisterProfileForm`（性別、身高、體重；時區自動帶入），沿用 #30 的 `RadioGroup`、`WeightInput` 與驗證規則。
- **C 批（等 PR #55 合併與規格確認）**
  - 新增 `lib/auth.ts` 的 `AuthService` 介面與 `lib/auth.http.ts` 實作（呼叫 `/api/v1/auth/*`）。
  - 新增 `AuthProvider`、`useAuth`、`AuthGuard`；未登入導向登入頁，已登入擋下登入、註冊、忘記密碼頁。
  - 新增頁面並串接 API：`RegisterPage`、`LoginPage`、`ForgotPasswordPage`、`VerifyCodePage`（`VerifyCodeInput`，60 秒重新發送倒數）、`ResetPasswordPage`；`EmailVerifyBanner`、`LogoutButton`；路由加入 `/login`、`/register`、`/forgot-password` 等。
- 每列 AC 至少一個前端測試，測試以 `vi.spyOn(authService, …)` 取代真實 API。

## Non-Goals

- 已登入裝置列表與個別登出（FR-AUTH-11，後續）。
- Google、Apple 登入（FR-AUTH-12，後續）。
- 個人資料與偏好（#30）、修改密碼與刪除帳號（#39）、通知鈴鐺（#37）。
- 套用設計稿的細節樣式：依 issue，#22 交付後另開 issue；本 change 使用現有共用元件與設計變數。
- 後端行為只在前端顯示結果，不在本 change 驗證：寄信與 1 分鐘內送達（AC-AUTH-05、11、13 的收信部分、NFR-AUTH-06）、連續 5 次失敗鎖定 15 分鐘的判斷（AC-AUTH-09）、登入狀態 30 天與 HttpOnly Cookie（FR-AUTH-07、NFR-AUTH-04）、帳號安全通知信（FR-AUTH-10）、密碼雜湊（NFR-AUTH-01）。

## Capabilities

### New Capabilities

- `email-auth`: 信箱註冊（兩步驟與信箱驗證）、註冊成功與加到主畫面、登入、登出、忘記與重設密碼，以及登入保護路由的前端行為。

### Modified Capabilities

（無）

## Impact

- 跨模組影響：
  - 會員：建立角色與個人資料頁（#30）用同一組欄位與驗證規則 → 需處理 → 沿用 #30 的 schema 與元件（PR #65）。
  - 運動紀錄：熱量計算需要體重 → 不需處理 → 建立角色時必填。
  - 通知：重設密碼後的帳號安全信 → 不需處理 → 由後端（#21、#40）寄送。
  - 紀錄查閱、紀錄編修、徽章：無。
- 程式：`src/components/`、`src/features/user/`、`src/lib/`（C 批）、`src/app/router.tsx`（C 批）、`src/locales/zh-TW.ts`。
- 套件：React Hook Form、Zod、`@hookform/resolvers`（由 PR #65 加入，本 change 不另外安裝）。
- 相依：PR #65（表單套件與 #30 的共用欄位）、PR #55（`/api/v1/auth`、`lib/apiClient.ts`、`src/types/api/auth.ts`）。

## Open Questions

1. **註冊流程**：規格是第一步只送暱稱、信箱、密碼，驗證信箱後才在建立角色填性別、身高、體重；PR #55 的 `POST /auth/signup` 一次要求 `weightKg` 與 `timezone`，也沒有性別、身高。要由後端拆成兩步，還是調整規格？
2. **忘記密碼**：規格是寄 6 位數驗證碼（30 分鐘有效、最多輸錯 3 次、60 秒後可重寄）；PR #55 的 `/auth/password/reset` 用重設連結的 `tokenHash`，沒有驗證碼。若改用連結，`VerifyCodePage`、`VerifyCodeInput` 與 AC-AUTH-11、12、15、16 都要調整。
3. **密碼規則**：規格要求至少 8 碼且包含英文與數字（#63）；PR #55 的 `passwordSchema` 只檢查 8 碼。前端依規格驗證，後端是否同步？
4. **重寄驗證信**：規格要求提示條可重寄（FR-AUTH-03），PR #55 沒有看到對應的 API。
5. **驗證完信箱但還沒建立角色就離開**：下次登入要導向哪裡，規格沒有寫。
6. **重寄驗證碼後，舊驗證碼是否失效**：PR #63 列為待確認。
7. **錯誤文字**：規格只定了「信箱格式不正確」「信箱或密碼錯誤，請再試一次」等幾句；密碼太短、缺少英文或數字、兩次密碼不同、暱稱空白的文字先暫定，在 design.md 列出。
8. **加到主畫面**：「立即加入」在不同瀏覽器的實際行為（Android 的安裝提示、iOS 只能說明手動步驟），以及 App 是否已有 PWA 設定，規格沒有寫；A 批只做彈窗與兩個按鈕的回呼。
