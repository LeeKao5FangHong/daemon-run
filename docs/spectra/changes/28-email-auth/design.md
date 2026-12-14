## Context

註冊與登入是所有頁面的入口（#28）。規格已依設計稿更新（PR #63）：註冊第一步填暱稱、信箱、密碼，驗證信箱後顯示註冊成功畫面，再按「建立角色」填性別、身高、體重。

目前的限制：

- `dev` 上沒有 React Hook Form、Zod；#30 已在 PR #65 加入，連同性別、體重等共用欄位與驗證規則。
- 後端 API 在 PR #55（`/api/v1/auth/*`，前端只透過 `lib/apiClient.ts` 呼叫，登入憑證在 HttpOnly Cookie），尚未合併，且與規格有 4 處不同（見 Open Questions 1–4）。
- `dev` 已有共用元件 `TextField`、`FieldError`、`Button`、`Dialog`、`Toast`、`AppShell`（#20、PR #51）。

## Goals / Non-Goals

**Goals:**

- 依相依關係分批實作，先完成不依賴 API 的畫面與共用元件。
- 表單元件只負責欄位、驗證與送出，不直接呼叫 API；API 由頁面（C 批）接上。
- 每條 AC 至少一個測試，測試名稱帶 AC 編號。

**Non-Goals:**

- 已登入裝置列表（FR-AUTH-11）、Google／Apple 登入（FR-AUTH-12）：後續。
- 個人資料與偏好（#30）、修改密碼與刪除帳號（#39）、通知鈴鐺（#37）。
- 套用設計稿的細節樣式：#22 交付後另開 issue。
- 後端行為（寄信、鎖定判斷、Cookie 有效期、密碼雜湊、安全通知信）：由 #21 負責，本 change 只處理前端顯示。

## Decisions

### 依相依關係分三批實作

- A 批：不依賴 API 的元件與表單。沒有用到表單套件的元件先做；`RegisterAccountForm`、`LoginForm` 等 PR #65 合併後做。
- B 批：`RegisterProfileForm`，沿用 #30 的 `RadioGroup`、`WeightInput`（`features/user/components`）與驗證規則（PR #65）。`RadioGroup` 的 `value` 放寬為可以是 `undefined`，讓性別一開始沒有預選。新帳號還沒有單位偏好，體重固定以 kg 輸入。
- C 批：`AuthService`、`AuthProvider`、`useAuth`、`AuthGuard`、各頁面與路由、忘記密碼流程。等 PR #55 合併、Open Questions 1–4 有結論後實作；屆時依結果用 `/spectra-ingest` 更新本 change。

替代方案：等 #55 合併後一次做完。缺點是 #28 是所有頁面的入口，延後會卡住其他功能的畫面整合。

### 沿用現有 TextField 與 Button，不另建 FormField

規格元件表列了 `FormField`，`dev` 上的 `TextField`（#20）已經包含欄位標題、輸入框與 `FieldError`，用途相同，不再新增 `FormField`。`SubmitButton` 包裝 `Button`，加上送出中的狀態。

### PasswordInput 在 TextField 加上尾端按鈕

`TextField` 新增選填的 `endAdornment`（放在輸入框右側），`PasswordInput` 用它放顯示／隱藏按鈕，切換 `type` 為 `password`／`text`。按鈕名稱固定為「顯示密碼」，以 `aria-pressed` 表示目前是否顯示（切換按鈕的名稱不隨狀態改變，避免螢幕閱讀器念出矛盾的狀態），用 `EyeIcon`／`EyeOffIcon`。

替代方案：`PasswordInput` 自己寫一份輸入框樣式。缺點是重複 `TextField` 的錯誤、停用樣式，之後改樣式要改兩處。

### Toast 新增上方位置

規格寫「上方以 toast 顯示『已驗證完成』」，現有 `Toast` 固定在畫面下方。新增選填 `position: 'top' | 'bottom'`（預設 `bottom`，現有用法不受影響）。

### 表單只回報值，錯誤狀態由頁面傳入

`RegisterAccountForm`、`LoginForm` 用 `onSubmit(values)` 回報，不知道 API 存在；「此信箱已註冊」（AC-AUTH-03）、「信箱或密碼錯誤」（AC-AUTH-08）由頁面依 API 結果以 props 傳入。這樣 A 批可以先完成並測試，C 批只需要接上。

### 驗證規則放在 features/user/schemas.ts

註冊與個人資料共用同一個檔案（#30 已建立）。驗證時機用 React Hook Form 的 `mode: 'onTouched'`：離開欄位後才顯示錯誤，之後隨輸入即時更新（AC-AUTH-01「輸入並離開欄位」）。表單無效時「下一步」「登入」停用。

### 介面文字放在 zhTW.auth

新文字放在 `src/locales/zh-TW.ts` 的 `auth`，不放進 #30 使用的 `user`，減少兩個分支同時修改同一段的衝突。規格沒有定的文字先暫定（見 Open Questions 7）。

### AuthService 先接登入、登出與目前使用者

#55 已提供 `/auth/login`、`/auth/logout`、`/auth/session`，#64 只會改註冊與忘記密碼。`lib/auth.ts` 的 `AuthService` 先定義這三個方法，`lib/auth.http.ts` 用 `apiClient` 實作；註冊與忘記密碼的方法等 #64 合併後再加。`getCurrentUser` 把 `unauthorized` 轉成 `null`，其他錯誤照常丟出。

### 登入狀態用 Query 保存，AuthProvider 只提供介面

目前使用者是伺服器資料，依 react-patterns.md 不複製到 Context：`AuthProvider` 內用 `useQuery(authKeys.session())` 讀取，Context 只放 `user`、`status`（`loading`／`signedIn`／`signedOut`）與 `login`、`logout` 函式。登入成功後用回應寫入快取；登出後先把目前使用者設為 `null`，再移除其他所有 Query，避免上一頁還看得到紀錄（AC-AUTH-10）。不用 `queryClient.clear()`：它會連同登入狀態的 Query 一起移除，畫面收不到「已登出」的更新。

### AuthGuard 先完成，等 #64 再套到既有路由

`AuthGuard` 這次完成並測試，路由只新增 `/login`。#64 完成前註冊流程不能用，若現在把首頁等路由包進 `AuthGuard`，組員本機開發時沒有帳號就看不到畫面。#64 合併、註冊可用後，再把既有路由包進 `AuthGuard` 並先在群組通知（任務 5.1）。

### 登入錯誤依錯誤代碼顯示

`LoginPage` 依 `ApiError.code` 決定提示：`invalid_credentials` 顯示「信箱或密碼錯誤，請再試一次」（不區分帳號是否存在，NFR-AUTH-02）；`account_locked` 以 toast 顯示「請 15 分鐘後再試」（AC-AUTH-09）；`rate_limited`、網路錯誤等以一般用語說明，不顯示錯誤碼（NFR-COM-08）。

### 設計稿與規格不一致時的處理（2026-12-08 與使用者確認）

比對 Penpot「A 註冊登入」頁後，依使用者決定：

- 介面文字以設計稿為準（登入標題、重新發送、密碼錯誤訊息）。
- 登入帳密錯誤依設計稿 23_Login_Error：兩個欄位標紅，密碼欄下方顯示「信箱或密碼錯誤，請再試一次」（仍滿足 AC-AUTH-08），上方另以 toast 顯示「登入失敗，請檢查帳號密碼」。網路等其他錯誤仍顯示在表單上方、欄位不標紅，避免誤以為帳密錯誤。
- 註冊第一步依設計稿 04_Register 加上密碼規則清單 `PasswordRuleList`：未輸入時三項灰色；開始輸入後逐項標示符合或未符合，有未符合時標題改為「密碼尚未符合規則」（28_Password_Invalid）。欄位下方的錯誤照舊顯示（AC-AUTH-02）。設定新密碼頁（第 5 組）沿用。
- 重新發送依設計稿是文字連結；仍用停用的 `button` 表示倒數中不可按（AC-AUTH-16）。
- 忘記密碼頁設計稿寫「手機或信箱」，依規格只做信箱。
- 驗證碼頁依設計稿 25_Verify_Code 有「確認」按鈕：輸滿 6 碼後按「確認」才送出，不自動送出。驗證碼欄位加 `autocomplete="one-time-code"`，手機可自動帶入信件中的驗證碼。
- 登入頁的「其他登入方式」是 Google、Apple 登入（FR-AUTH-12，後續），這次不做。
- 設計稿缺「請到信箱驗證」提示條與註冊步驟條，設計師會補上。

### 第 5 組依 #70 的 API 串接（2026-12-09）

PR #70（#64）已合併，Open Questions 1–5 由 API 回答：註冊分兩步（`POST /auth/signup` → 驗證連結 → `POST /me/profile`）、忘記密碼用 6 位數驗證碼、密碼規則與前端相同、有重寄驗證信 API、`currentUser.hasProfile` 為 `false` 時導向建立角色。

- **`AuthService` 新增方法**，全部用 `apiClient` 呼叫並以 `src/types/api/` 的 schema 驗證：`signup`、`resendSignup`、`verifyEmail(tokenHash)`、`createProfile`、`forgotPassword`、`verifyResetCode`、`resetPassword`。建立角色雖然是 `/me/profile`，但屬於註冊流程，放在 `AuthService`；#30 的讀取與修改個人資料另外放在 `features/user`。
- **`ApiError` 新增選填 `remainingAttempts`**：從錯誤本文讀取，只有 `code_invalid` 會帶（AC-AUTH-15）。其他用法不受影響。
- **登入狀態**：`verifyEmail` 成功會登入，回應寫入 `authKeys.session()`；`createProfile` 成功後把快取的 `hasProfile` 改為 `true`。
- **`AuthGuard` 檢查 `hasProfile`**：`require="signedIn"` 時，已登入但 `hasProfile` 為 `false` 導向 `/register/profile`。新增 `require="needsProfile"` 給建立角色頁：未登入導向 `/login`，已建立角色導向首頁。登入成功時 `hasProfile` 為 `false` 也導向建立角色。
- **路由**（規格沒有定，2026-12-09 與使用者確認）：

  | 網址 | 頁面 | 守門 |
  | --- | --- | --- |
  | `/register` | `RegisterPage`：第一步；送出後同頁顯示 `EmailVerifyBanner` | `signedOut` |
  | `/register/verified?token_hash=` | `VerifyEmailPage`：送出 `tokenHash`，成功顯示 `RegisterSuccessPage`（`isJustVerified`） | 不守門（連結本身會登入） |
  | `/register/profile` | `RegisterProfilePage`：第二步建立角色 | `needsProfile` |
  | `/forgot-password` | `ForgotPasswordPage` | `signedOut` |
  | `/forgot-password/verify` | `VerifyCodePage` | `signedOut` |
  | `/forgot-password/reset` | `ResetPasswordPage` | `signedOut` |

  驗證碼頁與重設密碼頁要用到信箱，從上一頁以 router state 傳入；重新整理後沒有信箱時回到 `/forgot-password`。驗證連結的網址由後端的信件樣板決定（`supabase/templates/confirmation.html`）。
- **既有頁面包進 `AuthGuard require="signedIn"`**：`AppLayout` 底下的路由全部包進去，元件展示頁 `/components` 除外（開發用，不需要帳號）。合併前先在群組通知：之後本機開發要先註冊帳號。
- **加到主畫面**：建立角色完成後以 router state 帶 `justRegistered` 進首頁，由 `AppLayout` 內的 `AddToHomePrompt` 顯示 `AddToHomeDialog`，不改首頁本身（#68）。專案還沒有 PWA 設定，「立即加入」在瀏覽器提供安裝提示（`beforeinstallprompt`）時呼叫它，沒有時（例如 iOS Safari）彈窗照設計稿 31b_Add_To_Home 顯示操作說明「點選瀏覽器「分享」→「加入主畫面」」，按「立即加入」只關閉彈窗（Open Questions 8）。與設計稿 31b 的差異（2026-12-11 對照）：設計稿把彈窗畫在註冊成功畫面上，本 change 依 FR-AUTH-13、AC-AUTH-14 在首頁跳出；設計稿一律顯示「分享 → 加入主畫面」說明，本 change 只在瀏覽器沒有安裝提示時顯示，避免 Chrome 使用者照著找不到的按鈕操作。站立會議告知設計師。
- **錯誤處理**：
  - 驗證連結 `verification_link_invalid`：顯示連結已失效，提供「重新註冊」「前往登入」。
  - 驗證碼 `code_invalid`：顯示剩餘次數（AC-AUTH-15）；`code_expired`（含重設密碼時 Cookie 過期）：以 toast 顯示驗證碼已失效並導回登入頁（AC-AUTH-12）。
  - 重設成功：導回登入頁並以 toast 顯示完成（AC-AUTH-13）。
  - 遮罩信箱：保留 `@` 前兩個字，其餘以 `***` 取代，例如 `es***@mail.com`（AC-AUTH-11）。
  - `rate_limited`、網路等其他錯誤以一般用語說明（NFR-COM-08）。
- **返回圖示**：依設計稿 24–28，忘記密碼流程的頁面左上角有返回圖示（`AuthLayout` 的選填 `onBack`）：沒有圓框的 `BackIcon` 28 px，可點範圍 48 px，位置 (12, 46)。忘記密碼頁回登入頁，驗證碼頁回忘記密碼頁。設定新密碼頁**不照設計稿回驗證碼頁，改回忘記密碼頁並自動填好信箱**（2026-12-09 與使用者確認）：驗證碼已用掉，回驗證碼頁只能等 60 秒倒數再重寄，畫面上的「驗證碼已寄至」也會誤導；站立會議告知設計師。
- **版面依設計稿（2026-12-11 與使用者確認）**：先前只對照文字，版面照規格元件表做成「置中卡片」；改為依設計稿 03–05、24–31：
  - 沒有卡片，標題在上方；背景和首頁相同（天空、雲、地景），由路由的 `AuthBackground` 提供，`AuthLayout` 不放背景色。規格 auth.md 元件表寫 `AuthLayout` 是「置中卡片版型」，PR 說明此差異，並另開規格 PR 修正。
  - 欄位名稱用浮動標籤（`TextField`、`SelectField` 的 `floatingLabel`）：沒有值時在框內，聚焦或有值時移到框的上緣，標籤一直存在，符合 NFR-COM-06。
  - 性別改用下拉選單 `SelectField`；主要按鈕用 `Button` 的 `xl`；建立角色頁與註冊成功頁加上吉祥物；驗證碼欄位的「驗證碼」標籤只給螢幕閱讀器。
  - 登入頁加上「其他登入方式」與 Google 按鈕（使用者 2026-12-11 決定）：Google 登入是後續（FR-AUTH-12），按下只以 toast 提示「Google 登入即將開放」（暫定）。標誌用 Google 官方四色「G」（`src/assets/brand/google-g.svg`）。
  - 信箱欄左側加信封 `MailIcon`（取自設計稿 24），密碼欄左側加空心鎖頭 `PasswordLockIcon`（取自設計稿 23、27、28；實心的 `LockIcon` 是通知設定用的，不共用）。設計稿只有忘記密碼頁的信箱欄有信封，使用者決定全部信箱欄統一加上。兩個圖示已加進 Penpot 元件庫「Icon / Mail 信箱」「Icon / Password Lock 密碼」（`TextField` 的 `startIcon`）。註冊頁副標題與標題同字級（設計稿 04）。
  - 設計稿 01_Welcome、02_Entry 原本規格沒有，2026-12-11 補成 FR-AUTH-14、AC-AUTH-18（`docs/auth-spec-gaps` 分支）。歡迎畫面每次未登入開啟都顯示（使用者決定）；只有開啟首頁 `/` 才導到歡迎畫面，直接開其他網址仍導到登入頁並記住原頁面，登入後回得去。登出仍回登入頁（AC-AUTH-10）。
  - 沒有照做：驗證碼格子的方形外框（沿用共用元件）。
- **導回登入頁時的提示**：全站的 `ToastHost` 只在 `AppLayout`，登入頁看不到，所以驗證碼失效、密碼已重設時用 router state 帶 `notice`（訊息與成功或錯誤），由 `LoginPage` 以上方 toast 顯示。
- **登入時信箱未驗證（`email_not_verified`）**：規格沒有寫（規格缺漏，站立會議回報）。2026-12-09 與使用者確認先這樣做：在表單上方顯示「請先到信箱完成驗證」，並提供重寄驗證信。

## Implementation Contract

**共用元件（`src/components/`）**

| 元件            | Props                                                                     | 行為                                                                 |
| --------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `TextField`     | 新增 `endAdornment?: ReactNode`、`invalid?: boolean`                     | `endAdornment` 放在輸入框右側；`invalid` 只標紅不顯示訊息；不傳時與現在相同 |
| `PasswordInput` | `TextField` 的 props（不含 `type`、`endAdornment`）                       | 預設隱藏；按眼睛按鈕切換顯示，`aria-pressed` 反映狀態                |
| `SubmitButton`  | `Button` 的 props，加上 `isSubmitting?: boolean`、`submittingLabel?`      | `type="submit"`；送出中時停用、`aria-busy`，文字改為送出中           |
| `Toast`         | 新增 `position?: 'top' \| 'bottom'`                                       | 預設 `bottom`                                                        |

**會員功能（`src/features/user/components/auth/`）**

| 元件                  | Props                                                                       | 行為                                                                                     |
| --------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `AuthLayout`          | `title`、`subtitle?`、`onBack?`、`illustration?`、`children`                 | 依設計稿：沒有卡片、標題在上方，背景由 `AuthBackground` 提供；寬 360 px 不破版；不含 `AppShell` 頁首 |
| `RegisterStepper`     | `currentStep: 1 \| 2`                                                       | 顯示兩個步驟與目前所在步驟，目前步驟有 `aria-current="step"`                             |
| `RegisterSuccessPage` | `isJustVerified?: boolean`、`onCreateCharacter: () => void`                 | 顯示註冊成功與「建立角色」按鈕；`isJustVerified` 時上方 toast 顯示「已驗證完成」          |
| `AddToHomeDialog`     | `isOpen`、`showManualHint?`、`onAccept: () => void`、`onDismiss: () => void` | 標題「加到主畫面」，按鈕「立即加入」「稍後再說」                                         |
| `RegisterAccountForm` | `onSubmit(values)`、`isSubmitting?`、`isEmailTaken?`、`onGoToLogin`、`onChangeEmail` | 暱稱、信箱、密碼、確認密碼；`isEmailTaken` 時顯示「此信箱已註冊」與兩個按鈕     |
| `LoginForm`           | `onSubmit(values)`、`isSubmitting?`、`isCredentialsInvalid?`、`errorMessage?` | 信箱、密碼；`isCredentialsInvalid` 時兩欄標紅、密碼欄下方顯示帳密錯誤；`errorMessage` 顯示在表單上方，以 `role="alert"` 讀出 |
| `PasswordRuleList`    | `password`、`confirmPassword`                                              | 密碼規則清單：至少 8 個字元、包含英文與數字、兩次輸入一致                                  |
| `RegisterProfileForm` | `onSubmit(values)`、`isSubmitting?`                                         | B 批：性別、身高、體重；時區由 `getBrowserTimeZone()` 帶入送出值                          |
| `AuthGuard`           | `require: 'signedIn' \| 'signedOut' \| 'needsProfile'`                     | 第 5 組：`signedIn` 時 `hasProfile` 為 `false` 導向 `/register/profile`；`needsProfile` 見上方 |
| `ForgotPasswordForm`  | `onSubmit({ email })`、`isSubmitting?`、`errorMessage?`                     | 信箱欄位與「寄送驗證碼」                                                                 |
| `ResetPasswordForm`   | `onSubmit({ password })`、`isSubmitting?`、`errorMessage?`                  | 新密碼、確認密碼與 `PasswordRuleList`，規則同註冊                                        |
| `AddToHomePrompt`     | 無                                                                          | 放在 `AppLayout`；router state 有 `justRegistered` 時顯示 `AddToHomeDialog`              |
| 頁面                  | 無                                                                          | `RegisterPage`、`VerifyEmailPage`、`RegisterProfilePage`、`ForgotPasswordPage`、`VerifyCodePage`、`ResetPasswordPage` 接上 `AuthService` 與路由 |

**驗證規則（`src/features/user/schemas.ts`）**

| Schema                | 欄位與規則                                                                                          |
| --------------------- | --------------------------------------------------------------------------------------------------- |
| `registerAccountSchema` | `nickname` 去空白後不可空白；`email` 信箱格式；`password` 至少 8 碼且含英文與數字；`confirmPassword` 與 `password` 相同 |
| `loginSchema`         | `email`、`password` 不可空白（格式由後端判斷，避免透露規則以外的資訊）                              |
| `registerProfileSchema` | B 批：`profileFormSchema.pick` 性別、身高、體重，與個人資料同一組範圍 |

**暫定文字（`zhTW.auth`）**

| 情境               | 文字                                 | 來源   |
| ------------------ | ------------------------------------ | ------ |
| 信箱格式錯誤       | 信箱格式不正確                       | AC-AUTH-01 |
| 信箱已註冊         | 此信箱已註冊、前往登入、換一個信箱   | AC-AUTH-03 |
| 登入失敗           | 信箱或密碼錯誤，請再試一次；toast：登入失敗，請檢查帳號密碼 | AC-AUTH-08；toast 依設計稿 |
| 驗證完成           | 已驗證完成                           | AC-AUTH-06 |
| 加到主畫面         | 加到主畫面、立即加入、稍後再說       | AC-AUTH-14 |
| 暱稱空白           | 請輸入暱稱                           | 暫定   |
| 密碼不符規則       | 至少 8 碼，需包含英文與數字          | 設計稿 |
| 兩次密碼不同       | 兩次輸入的密碼不一致                 | 設計稿 |
| 密碼規則清單       | 密碼規則、密碼尚未符合規則；至少 8 個字元、包含英文與數字、兩次輸入一致 | 設計稿 |
| 步驟名稱           | 帳號資料、建立角色                   | 暫定   |
| 登入欄位空白       | 請輸入信箱、請輸入密碼               | 暫定   |
| 登入按鈕           | 登入                                 | 暫定   |
| 註冊成功           | 註冊成功！；接下來，一起建立屬於你的冒險角色吧 | 設計稿（2026-12-09 更新） |
| 加到主畫面說明     | 把 daemon run 放到手機主畫面（換行）每天一鍵開始運動冒險！；點選瀏覽器「分享」→「加入主畫面」 | 設計稿（2026-12-09 更新） |
| 登入標題 | 回來繼續你的冒險 | 設計稿 |
| 登入其他錯誤 | 登入失敗，請稍後再試 | 暫定 |
| 帳號鎖定 | 請 15 分鐘後再試 | AC-AUTH-09 |
| 登出 | 登出、登出失敗，請稍後再試 | 暫定 |
| 驗證信提示條 | 請到信箱驗證；重寄驗證信 | AC-AUTH-05；按鈕暫定 |
| 驗證碼 | 驗證碼錯誤，請重新輸入（剩餘 N 次）；沒收到？ N 秒後可重新發送；重新發送驗證碼 | AC-AUTH-15；重新發送依設計稿 |
| 驗證碼已寄出 | 驗證碼已寄至 {遮罩信箱} | AC-AUTH-11 |
| 驗證碼失效 | 驗證碼已失效，請重新申請 | 暫定（AC-AUTH-12 只寫「已失效」） |
| 重設完成 | 密碼已重設，請用新密碼登入 | 暫定 |
| 登入頁連結 | 忘記密碼？；還沒有帳號？立即註冊 | 設計稿 03_Login |
| 註冊標題 | 建立帳號，開啟你的運動之旅 | 設計稿 04_Register |
| 信箱已註冊說明 | 這個信箱已經建立過帳號，要直接登入嗎？ | 設計稿 29_Register_Duplicate |
| 建立角色標題 | 建立角色 | 設計稿 05_CharacterSetup |
| 忘記密碼 | 忘記密碼；輸入註冊時的信箱，我們會寄送 6 位數驗證碼給你；發送驗證碼 | 設計稿 24_Forgot_Password（「手機或」依規格拿掉） |
| 輸入驗證碼 | 輸入驗證碼；確認 | 設計稿 25_Verify_Code |
| 設定新密碼 | 設定新密碼；輸入新密碼；再次輸入新密碼確認；完成 | 設計稿 27_New_Password |
| 驗證連結失效 | 驗證連結已失效；連結可能已過期或已使用過；重新註冊；前往登入 | 暫定 |
| 信箱未驗證 | 請先到信箱完成驗證 | 暫定（規格缺漏） |
| 重寄驗證信成功 | 驗證信已重寄 | 暫定 |
| 一般錯誤 | 操作太頻繁，請稍後再試；發生錯誤，請稍後再試 | 暫定（NFR-COM-08） |

## Risks / Trade-offs

- [C 批介面可能要重做] → A、B 批的表單不碰 API，只用 props 回報；C 批等 #55 合併再設計。
- [`schemas.ts`、`zh-TW.ts` 與 #30 同時修改] → 等 PR #65 合併後才建立表單相關內容；文字放在 `auth` 區塊。
- [修改共用元件 `TextField`、`Toast`] → 只新增選填 props，預設行為不變；現有測試必須全部通過。

## Migration Plan

無資料遷移。PR #65 合併後把 `dev` 合進本分支，再做表單；PR #55 合併後用 `/spectra-ingest` 更新 C 批的設計與任務。

## Open Questions

1. ~~註冊流程：規格分兩步，PR #55 的 `POST /auth/signup` 一次要求 `weightKg`、`timezone`。~~ 已由 #70 解決：分兩步。
2. ~~忘記密碼：規格用 6 位數驗證碼，PR #55 用重設連結 `tokenHash`。~~ 已由 #70 解決：6 位數驗證碼。
3. ~~密碼規則：規格要求含英文與數字，PR #55 只檢查 8 碼。~~ 已由 #70 解決：後端同樣檢查英文與數字。
4. ~~重寄驗證信：PR #55 沒有對應 API。~~ 已由 #70 解決：`POST /auth/signup/resend`。
5. ~~驗證完信箱但還沒建立角色就離開，下次登入導向哪裡。~~ 已由 #70 解決：`hasProfile` 為 `false` 時導向建立角色。
6. 重寄驗證碼後舊驗證碼是否失效（後端行為，前端不受影響）。
7. 暫定文字（上表標「暫定」者）。2026-12-09 已對過 Penpot「A 註冊登入」頁，設計稿有的文字已更新。
8. 加到主畫面的實際行為與 PWA 設定（暫定作法見「第 5 組依 #70 的 API 串接」）。
9. 登入時信箱未驗證（`email_not_verified`）的畫面：規格沒有寫，先照「第 5 組依 #70 的 API 串接」實作，站立會議回報規格缺漏。
