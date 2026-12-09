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
- 設計稿缺「請到信箱驗證」提示條與註冊步驟條，設計師會補上。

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
| `AuthLayout`          | `title`、`children`                                                         | 置中卡片，寬 360 px 不破版；不含 `AppShell` 頁首                                         |
| `RegisterStepper`     | `currentStep: 1 \| 2`                                                       | 顯示兩個步驟與目前所在步驟，目前步驟有 `aria-current="step"`                             |
| `RegisterSuccessPage` | `isJustVerified?: boolean`、`onCreateCharacter: () => void`                 | 顯示註冊成功與「建立角色」按鈕；`isJustVerified` 時上方 toast 顯示「已驗證完成」          |
| `AddToHomeDialog`     | `isOpen`、`onAccept: () => void`、`onDismiss: () => void`                   | 標題「加到主畫面」，按鈕「立即加入」「稍後再說」                                         |
| `RegisterAccountForm` | `onSubmit(values)`、`isSubmitting?`、`isEmailTaken?`、`onGoToLogin`、`onChangeEmail` | 暱稱、信箱、密碼、確認密碼；`isEmailTaken` 時顯示「此信箱已註冊」與兩個按鈕     |
| `LoginForm`           | `onSubmit(values)`、`isSubmitting?`、`isCredentialsInvalid?`、`errorMessage?` | 信箱、密碼；`isCredentialsInvalid` 時兩欄標紅、密碼欄下方顯示帳密錯誤；`errorMessage` 顯示在表單上方，以 `role="alert"` 讀出 |
| `PasswordRuleList`    | `password`、`confirmPassword`                                              | 密碼規則清單：至少 8 個字元、包含英文與數字、兩次輸入一致                                  |
| `RegisterProfileForm` | `onSubmit(values)`、`isSubmitting?`                                         | B 批：性別、身高、體重；時區由 `getBrowserTimeZone()` 帶入送出值                          |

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
| 註冊成功標題       | 註冊成功                             | 暫定   |
| 加到主畫面說明     | 把 App 加到主畫面，下次可以直接開啟  | 暫定   |
| 登入標題 | 回來繼續你的冒險 | 設計稿 |
| 登入其他錯誤 | 登入失敗，請稍後再試 | 暫定 |
| 帳號鎖定 | 請 15 分鐘後再試 | AC-AUTH-09 |
| 登出 | 登出、登出失敗，請稍後再試 | 暫定 |
| 驗證信提示條 | 請到信箱驗證；重寄驗證信 | AC-AUTH-05；按鈕暫定 |
| 驗證碼 | 驗證碼錯誤，請重新輸入（剩餘 N 次）；沒收到？ N 秒後可重新發送；重新發送驗證碼 | AC-AUTH-15；重新發送依設計稿 |

## Risks / Trade-offs

- [C 批介面可能要重做] → A、B 批的表單不碰 API，只用 props 回報；C 批等 #55 合併再設計。
- [`schemas.ts`、`zh-TW.ts` 與 #30 同時修改] → 等 PR #65 合併後才建立表單相關內容；文字放在 `auth` 區塊。
- [修改共用元件 `TextField`、`Toast`] → 只新增選填 props，預設行為不變；現有測試必須全部通過。

## Migration Plan

無資料遷移。PR #65 合併後把 `dev` 合進本分支，再做表單；PR #55 合併後用 `/spectra-ingest` 更新 C 批的設計與任務。

## Open Questions

1. 註冊流程：規格分兩步，PR #55 的 `POST /auth/signup` 一次要求 `weightKg`、`timezone`。
2. 忘記密碼：規格用 6 位數驗證碼，PR #55 用重設連結 `tokenHash`。
3. 密碼規則：規格要求含英文與數字，PR #55 只檢查 8 碼。
4. 重寄驗證信：PR #55 沒有對應 API。
5. 驗證完信箱但還沒建立角色就離開，下次登入導向哪裡。
6. 重寄驗證碼後舊驗證碼是否失效（PR #63 待確認）。
7. 暫定文字（上表標「暫定」者）。
8. 加到主畫面的實際行為與 PWA 設定。
