## Context

後端是一支 Edge Function（Hono，Deno），外部依賴集中在 `ApiDeps`；寄信目前只有 `deps.mail`（Supabase Auth 的驗證信與忘記密碼驗證碼，test:db 換成記錄呼叫的假實作）。通知由 #37 的 `_shared/notify.ts` `createNotification` 建立，已處理使用者設定、24 小時上限與每週摘要的勿擾延後，`account_security` 固定開啟、預設管道為 App 內與信箱，但沒有任何呼叫點，也不會寄信。

Resend 已在 #111 接好（網域 `daemon-run.app`，SPF、DKIM、DMARC 通過），金鑰 `RESEND_API_KEY` 目前只給 Supabase Auth 的 SMTP 用。

## Goals / Non-Goals

**Goals**

- 修改密碼、重設密碼、申請刪除帳號、新裝置登入時，建立一則帳號安全通知並寄信（FR-NOTI-10、FR-AUTH-10、FR-ACC-02）
- 寄信模組與範本給 #40 第二部分（每週摘要）沿用

**Non-Goals**

- 每週摘要、排程、退訂（第二部分）
- 裝置管理畫面

## Decisions

### 寄信放在 `ApiDeps.email`，test:db 換成記錄呼叫

新增 `EmailSender` 介面（`send({ to, subject, html, text })`），`createDeps` 依 `RESEND_API_KEY` 建立 Resend 版本（`POST https://api.resend.com/emails`，寄件人 `daemon run <noreply@daemon-run.app>`）；沒有金鑰時用只記錄不寄的版本（`console.warn` 只印信件類型，不印收件地址）。test:db 的 `createTestDeps` 換成把信存進陣列的版本，和 `deps.mail` 的做法相同。

### 範本用 React Email（使用者 2026-12-20 決定）

不手寫 HTML 字串。範本放在 `supabase/functions/_shared/email/`：共用外框 `EmailLayout`（logo、配色、頁尾）與 `AccountSecurityEmail`（三種觸發共用，依 kind 換標題與內文）。用 `@react-email/components` 轉出的 `render`、`toPlainText` 產生 HTML 與純文字版。文字放在範本旁的常數，不放進前端的 `src/locales`（Edge Function 不載入前端程式碼）。

- Deno：`api/deno.json` 的 imports 加入 `react`、`@react-email/components`、`@react-email/render`（npm 指定版本），`compilerOptions` 設 `jsx: react-jsx`、`jsxImportSource: react`。
- Node（vitest、test:db、tsc）：`tsconfig.node.json` 的 include 加入 `supabase/functions/**/*.tsx` 並設 `jsx: react-jsx`；套件加進根目錄 `package.json` 的 devDependencies（前端不 import，和 `@supabase/supabase-js` 相同）。
- 版本：`@react-email/components` 1.0.12、`@react-email/render` 2.3.2，React 沿用專案的 19。

### 帳號安全通知集中在 `notifyAccountSecurity`

`_shared/accountSecurity.ts` 的 `notifyAccountSecurity(deps, { userId, email, kind, ... })`：

1. 呼叫 `createNotification` 建立 App 內通知（`account_security`，不受 24 小時上限與勿擾時段影響，現有邏輯已處理）。
2. 管道含 `email` 時用範本寄信。登入、修改密碼、重設密碼、刪除帳號都需要已驗證的信箱，所以不另外檢查驗證狀態。
3. 任何一步失敗只記錄、不往外丟：密碼已經改好或帳號已進入待刪除期，不能因為通知失敗回報錯誤（和徽章通知的做法一致）。

各觸發的內容：

| kind | App 內標題 | 內容 | 連結 |
| --- | --- | --- | --- |
| `new_device` | 新裝置登入 | 時間（使用者時區）、瀏覽器與作業系統；不是本人請立即修改密碼 | `/profile` |
| `password_changed` | 密碼已變更 | 時間；不是本人請用忘記密碼重設 | null |
| `deletion_requested` | 帳號將於 M 月 D 日刪除 | 預定刪除日；期間登入即可在設定取消 | `/profile` |

時間依 `profiles.timezone` 格式化；沒有個人資料時用 `Asia/Taipei`。

信中按鈕連到 Edge Function secret `APP_URL`（前端網址），沒設定時不放按鈕。不用請求的 `Origin`：它沒有驗證，知道密碼的人可以偽造 `Origin` 登入，讓新裝置通知信裡出現釣魚網址。

### 新裝置：長期裝置 Cookie＋`internal.known_devices`

- Cookie `dr_device`：32 bytes 隨機值（base64url），HttpOnly、Secure、SameSite=Lax、path `/api`、效期 1 年；每次登入成功重寫以延長效期，登出不清除。
- 資料表 `internal.known_devices`（user_id 參照 `auth.users` on delete cascade、`token_hash` SHA-256、`label`、`first_seen_at`、`last_seen_at`，`unique (user_id, token_hash)`），只透過資料庫函式存取，和 `internal.login_attempts` 相同。
- 函式 `public.register_login_device(p_user_id, p_token_hash, p_label) returns boolean`：已知時更新 `last_seen_at` 回傳 false；不認得時新增並回傳「這個帳號原本就有其他已知裝置」。所以帳號第一次登記（註冊後第一次登入、功能上線前註冊的帳號）不發通知，只有 service role 可以呼叫。
- 密碼登入（`logIn`）成功後登記，回傳 true 才發 `new_device`。點驗證連結登入（`verifyEmail`）只登記不發。
- `label` 由 User-Agent 簡單判斷作業系統或裝置（Windows、macOS、iPhone、iPad、Android、ChromeOS、Linux）與瀏覽器（Edge、Chrome、Firefox、Safari、Samsung Internet），寫成「Windows・Chrome」（照 Penpot 27-04c2）；認不出來寫「未知的裝置」。

## Implementation Contract

- `EmailSender.send` 失敗時丟錯；`notifyAccountSecurity` 吃下並 `console.error`（只印 kind 與錯誤碼）。
- 路由只負責讀寫 Cookie；判斷與通知在 services，方便用假的 client 測。
- `register_login_device` 失敗不影響登入（只記錄），登入回應照常。

## Risks / Trade-offs

- 清 Cookie、無痕視窗、換瀏覽器都會收到新裝置通知（使用者已接受）。
- React Email 在 Edge Function 會增加冷啟動時間與函式大小。2026-12-20 以 edge-runtime v1.82.0 實測：第一次產生信件約 170 ms，之後幾 ms。
- Resend 免費額度與驗證信共用。

## Open questions

1. Edge Function 的 `RESEND_API_KEY` secret 由 Deploy dev workflow 設定還是手動設定（和 boolenboom 確認）
2. 範本外觀已對照 Penpot「#27 通知」27-04c1／c2／c3（文字、資訊框、黃色警示框、按鈕位置、頁尾）；設計稿沒有深色版，深色模式沿用 supabase/templates 的做法
