---
id: member-auth
title: 註冊與登入
module: member
covers: [FR-AUTH-01..12, NFR-AUTH-01..06, AC-AUTH-01..13]
depends_on: [README.md, ../shared/nfr-common.md]
status: draft
---

# 註冊與登入

MVP 只做 Email + 密碼；註冊分兩步，第二步填體重，因為熱量計算需要它。Google、Apple 登入與裝置管理放後續版本。資料模型見 [01 會員](README.md)。

## 功能說明

**註冊**

1. 輸入 Email、密碼、確認密碼，欄位即時驗證。
2. 填寫暱稱與體重；時區由瀏覽器自動帶入。
3. 建立帳號並自動登入，同時寄出驗證信；首頁顯示「請驗證 Email」提示，可重寄。
4. 點擊信中連結完成驗證。未驗證可照常使用，只是不寄 Email 通知。

**登入與登出**

1. 輸入 Email 與密碼登入，成功後進入首頁。
2. 登入狀態保持 30 天。
3. 登出後回到登入頁。

**忘記密碼**

1. 輸入 Email，系統寄出重設連結（不論帳號是否存在，畫面提示都一樣）。
2. 連結 30 分鐘內有效、只能用一次。
3. 設定新密碼與確認密碼 → 顯示完成提示 → 導回登入頁。

## 功能需求（FR）

| 編號 | 需求 | 範圍 |
| --- | --- | --- |
| FR-AUTH-01 | 使用者可用 Email 與密碼註冊，密碼需輸入兩次確認 | MVP |
| FR-AUTH-02 | 註冊第二步填寫暱稱與體重（皆必填），時區自動帶入 | MVP |
| FR-AUTH-03 | 註冊後寄出驗證信；可重寄；未驗證帳號不寄 Email 通知 | MVP |
| FR-AUTH-04 | Email 已註冊時提示，並提供登入與忘記密碼入口 | MVP |
| FR-AUTH-05 | 欄位即時驗證：Email 格式、密碼至少 8 碼、兩次密碼一致、體重 20–300 kg | MVP |
| FR-AUTH-06 | 使用者可用 Email 與密碼登入，失敗時顯示錯誤提示 | MVP |
| FR-AUTH-07 | 登入狀態保持 30 天 | MVP |
| FR-AUTH-08 | 使用者可登出 | MVP |
| FR-AUTH-09 | 忘記密碼：寄出重設連結，30 分鐘內有效、只能用一次 | MVP |
| FR-AUTH-10 | 重設密碼成功後寄出帳號安全通知信 | MVP |
| FR-AUTH-11 | 已登入裝置列表與個別登出 | 後續 |
| FR-AUTH-12 | Google、Apple 登入；同一 Email 自動合併帳號 | 後續 |

## 非功能需求（NFR）

| 編號 | 類別 | 需求 |
| --- | --- | --- |
| NFR-AUTH-01 | 安全 | 密碼以 bcrypt 或 Argon2 加鹽雜湊儲存，不存明碼 |
| NFR-AUTH-02 | 安全 | 登入失敗與忘記密碼的訊息不透露帳號是否存在 |
| NFR-AUTH-03 | 安全 | 同一帳號連續 5 次登入失敗，鎖定 15 分鐘（暫定） |
| NFR-AUTH-04 | 安全 | 登入憑證存於 HttpOnly、Secure Cookie，前端 JavaScript 讀不到 |
| NFR-AUTH-05 | 效能 | 註冊、登入 API 的 p95 回應時間小於 1 秒 |
| NFR-AUTH-06 | 可靠度 | 驗證信與重設信在 1 分鐘內送達 |

**引用的共用非功能需求**（完整內容見 [shared/nfr-common.md](../shared/nfr-common.md)）

| 編號 | 項目 | 本頁補充 |
| --- | --- | --- |
| NFR-COM-01 | 全站 HTTPS | |
| NFR-COM-03 | 個人資料保護 | 密碼存法見 NFR-AUTH-01 |
| NFR-COM-04 | 瀏覽器支援 | |
| NFR-COM-05 | 手機版面 | |
| NFR-COM-06 | 無障礙（WCAG 2.1 AA） | |
| NFR-COM-08 | 載入與錯誤提示 | |
| NFR-COM-09 | 載入速度 | API 時間見 NFR-AUTH-05 |
| NFR-COM-11 | 繁體中文介面 | |

若後端採用 Supabase，NFR-AUTH-01、03、04、06 大多由 Supabase Auth 提供，需確認其設定可符合。

## 驗收條件（AC）

| 編號 | 需求 | 前提 | 操作 | 預期結果 |
| --- | --- | --- | --- | --- |
| AC-AUTH-01 | FR-AUTH-05 | 在註冊第一步 | 輸入「abc@」並離開欄位 | 欄位下方顯示「Email 格式不正確」；「下一步」不可按 |
| AC-AUTH-02 | FR-AUTH-01、05 | 在註冊第一步，Email 有效 | 密碼輸入 7 碼；或兩次密碼輸入不同 | 顯示對應錯誤，無法進入第二步 |
| AC-AUTH-03 | FR-AUTH-04 | 該 Email 已有帳號 | 以該 Email 送出第一步 | 顯示「此 Email 已註冊」及登入、忘記密碼連結 |
| AC-AUTH-04 | FR-AUTH-02、05 | 在註冊第二步 | 不填體重，或填 500 | 「完成註冊」不可按，提示範圍 20–300 kg |
| AC-AUTH-05 | FR-AUTH-02、03 | 兩步皆已正確填寫 | 按「完成註冊」 | 帳號建立並自動登入，進入首頁；頂端顯示「請驗證 Email」與重寄按鈕；信箱 1 分鐘內收到驗證信 |
| AC-AUTH-06 | FR-AUTH-03 | 已收到驗證信 | 點擊信中連結 | 顯示驗證成功；首頁不再顯示提示 |
| AC-AUTH-07 | FR-AUTH-06、07 | 已有帳號，未登入 | 以正確帳密登入，關閉瀏覽器後於 29 天內重開 | 登入後進入首頁；重開時不需再登入 |
| AC-AUTH-08 | FR-AUTH-06、NFR-AUTH-02 | 未登入 | 分別以錯誤密碼、不存在的 Email 登入 | 兩者都顯示「Email 或密碼不正確」 |
| AC-AUTH-09 | NFR-AUTH-03 | 該帳號已連續登入失敗 4 次 | 再輸入錯誤密碼一次，接著輸入正確密碼 | 顯示「請 15 分鐘後再試」；15 分鐘內正確密碼也無法登入 |
| AC-AUTH-10 | FR-AUTH-08 | 已登入 | 按登出，再按瀏覽器上一頁 | 回到登入頁；上一頁看不到任何紀錄 |
| AC-AUTH-11 | FR-AUTH-09、NFR-AUTH-02 | 在忘記密碼頁 | 分別輸入已註冊與未註冊的 Email 送出 | 兩者都顯示「若此 Email 已註冊，我們已寄出重設連結」；只有已註冊者收到信 |
| AC-AUTH-12 | FR-AUTH-09 | 重設連結已超過 30 分鐘，或已用過 | 開啟連結 | 顯示「連結已失效」與重新申請按鈕 |
| AC-AUTH-13 | FR-AUTH-09、10 | 已開啟有效的重設連結 | 輸入並確認新密碼後送出 | 顯示完成並導回登入頁；舊密碼無法登入、新密碼可以；信箱收到帳號安全通知 |

## 元件

| 元件 | 類型 | 用途 |
| --- | --- | --- |
| AuthLayout | 版型 | 登入、註冊、忘記密碼共用的置中卡片版型 |
| RegisterPage | 頁面 | 註冊兩步驟的容器 |
| RegisterStepper | 區塊 | 顯示目前在第幾步 |
| RegisterAccountForm | 區塊 | 第一步：Email、密碼、確認密碼 |
| RegisterProfileForm | 區塊 | 第二步：暱稱、體重 |
| LoginPage / LoginForm | 頁面 / 區塊 | 登入表單與錯誤提示 |
| ForgotPasswordPage / ForgotPasswordForm | 頁面 / 區塊 | 輸入 Email 申請重設 |
| ResetPasswordPage / ResetPasswordForm | 頁面 / 區塊 | 設定新密碼；處理連結失效狀態 |
| EmailVerifyResultPage | 頁面 | 驗證成功或失敗結果 |
| EmailVerifyBanner | 區塊 | 首頁頂端「請驗證 Email」提示與重寄按鈕 |
| FormField / FieldError | 共用 | 欄位標題、輸入框與錯誤訊息 |
| PasswordInput | 共用 | 密碼欄位，含顯示／隱藏切換 |
| SubmitButton | 共用 | 送出按鈕，含載入中與停用狀態 |
| LogoutButton | 共用 | 登出，放在設定頁或使用者選單 |
| AuthGuard | 路由 | 未登入時導向登入頁；已登入時擋下登入、註冊頁 |
| useAuth | Hook | 取得登入狀態與使用者，提供 register、login、logout、resendVerification |
| AuthProvider | Context | 在 App 最外層保存登入狀態，供 useAuth 讀取 |
