## Context

- 認證 API 都在 Edge Function `api`（Hono）。註冊、重寄驗證信、忘記密碼經 `AuthMail` 呼叫 Supabase Auth 寄信；登入先查 `internal.login_attempts` 的鎖定，再呼叫 Supabase Auth 的密碼登入。
- 後端另外有兩處自己呼叫密碼登入：確認目前密碼（`verifyPassword`，修改密碼與刪除帳號用）、重設密碼完成後自動登入。所以不能開 Supabase Auth 內建的 `[auth.captcha]`，否則這兩處也會被要求附驗證碼（auth.md NFR-AUTH-07 的補充說明）。
- 所有登入後的路由都經過 `session.ts` 的 `requireSession` 中介層取得使用者，這裡是加上頻率限制的單一入口。
- 正式站經 Vercel 轉發到 Supabase，後端看到的連線 IP 是 Vercel 的（`clientIpOf` 的註解），所以頻率限制依使用者帳號，不依 IP（NFR-COM-13）。
- 前端的登入服務介面在 `src/lib/auth.ts`（`AuthService`），註冊、登入、忘記密碼、驗證碼頁都透過它呼叫 API；登入經 `AuthProvider` 的 `login`。
- 規格 PR #227 尚未合併，本 change 假設照它通過。CSP 在 #217（尚未合併）。

## Goals / Non-Goals

**Goals:**

- 四個認證 API（`/auth/signup`、`/auth/signup/resend`、`/auth/login`、`/auth/password/forgot`）只在 Turnstile 驗證通過後才執行，沒通過回 `captcha_failed`，不寄信、不計入登入失敗（NFR-AUTH-07、AC-AUTH-21、AC-AUTH-22）。
- 前端在會呼叫這四個 API 的畫面放 `TurnstileWidget`，把驗證結果帶進請求。
- 登入後的 API 依使用者帳號限制每分鐘次數，超過回 429 `rate_limited` 並帶 `Retry-After`（NFR-COM-13）。

**Non-Goals:**

- 不開 Supabase Auth 內建的 `[auth.captcha]`（理由見 Context）。
- 不依 IP 限流，也不做依 IP 封鎖的陷阱網址：拿不到使用者真正的 IP。
- 不做表單陷阱欄位（honeypot）：使用者決定 #215 做完再考慮。
- 不改寄信額度設定（`email_sent` 維持 30），也不寫寄信量監控；評估結果已寫在 auth.md。
- 不為登入後頁面新增專屬的頻率限制畫面：被擋時沿用各頁現有的一般錯誤提示（NFR-COM-08）。
- 輸入驗證碼、設定新密碼、驗證信箱連結不加機器人驗證（NFR-AUTH-07 明寫已有次數限制）。

## Decisions

### Turnstile 驗證由 api 函式向 siteverify 確認

前端取得 Turnstile 回傳的 token，放在請求的 `captchaToken` 欄位；api 函式把 secret、token（`response`）與使用者 IP（`remoteip`）以 form-urlencoded 送到 `https://challenges.cloudflare.com/turnstile/v0/siteverify`，以下都成立才繼續（參考 Cloudflare 的 Turnstile 整合說明，2026-12-23 讀取）：

- `success` 為 `true`。
- `action` 等於該路由的 action：`signup`、`resend_signup`、`login`、`forgot_password`（前端 render 時帶同一個值），避免一個畫面取得的 token 被拿去打另一個 API。
- 有設定 `TURNSTILE_HOSTNAMES`（逗號分隔，例如 `beta.daemon-run.app`）時，`hostname` 必須在清單內；沒設定時不檢查（本機與 `test:db`）。

token 不是字串、空字串或超過 2048 字元時，不呼叫 siteverify 直接視為沒通過。

使用 Cloudflare 測試 secret（本機、verify 專案）時，siteverify 的回應沒有 `action`、`hostname` 固定為 `example.com`，並帶 `metadata.result_with_testing_key: true`（2026-12-23 實測）。這種回應只檢查 `success`，不檢查 action 與 hostname；正式 secret 不會回傳這個標記。檢查放在 service 函式最前面（`signUp`、`resendSignup`、`logIn`、`requestPasswordResetCode`），在登入鎖定查詢與任何寄信之前，所以沒通過時不會寄信、也不會動到登入失敗次數。

驗證器以 `ApiDeps.captcha`（`CaptchaVerifier` 介面，`verify(token, action, clientIp?)`）注入：正式環境由 `createDeps` 依 `TURNSTILE_SECRET_KEY` 建立；`test:db` 換成不連外網的假實作。

替代方案：Supabase 內建 `[auth.captcha]`（會擋到 `verifyPassword` 與重設後自動登入，否決）；用 Hono 中介層從標頭讀 token（要另外處理 OpenAPI 文件，且 token 與表單資料分開不好追，否決）。

### captchaToken 是選填欄位，缺少時回 captcha_failed

四個請求 schema 加 `captchaToken: z.string().optional()`。設成選填而不是必填，是為了讓缺少時回 `captcha_failed`（AC-AUTH-21「缺少驗證結果」），而不是 Zod 驗證失敗的 `invalid_request`。

### 驗證失敗、Turnstile 連不上、沒設定 secret 都視為沒通過

siteverify 回 `success: false`、`action` 或 `hostname` 不符、非 2xx 回應、網路錯誤或逾時（10 秒），以及 `TURNSTILE_SECRET_KEY` 沒設定時，一律丟 `EndpointError('captcha_failed')`。連不上或沒設定時另外 `console.error`（不記錄 token）。寧可讓使用者暫時無法註冊登入，也不要在驗證失效時放行寄信。

### TurnstileWidget 直接載入 Cloudflare 的 script，不加套件

`src/components/TurnstileWidget.tsx` 以 explicit render 模式載入 `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit`（整個 App 只載入一次），呈現在傳入的容器。設定：`appearance: 'interaction-only'`（不需要互動時不佔版面）、`language: 'zh-tw'`、`theme: 'auto'`、`refresh-expired: 'auto'`。呼叫端傳入 `action`（同上一項的四個值），透過 `onToken(token | null)` 回報結果，`ref` 提供 `reset()`。元件名稱照 auth.md 元件表的 `TurnstileWidget`。

site key 是公開值（會出現在網頁原始碼），直接寫在程式裡：正式建置用使用者建立的 widget `0x4AAAAAAG9m3lV6pTj6dmOl`；開發模式（`import.meta.env.DEV`）用 Cloudflare 永遠通過的測試 site key `1x00000000000000000000AA`，搭配本機的測試 secret。兩種模式都可用 `VITE_TURNSTILE_SITE_KEY` 覆寫（例如本機想用真正的 widget 測試）。這樣 Vercel 不需要另外設定環境變數。

替代方案：`@marsidev/react-turnstile` 等套件（技術選型沒有，要另外問使用者；本身需求很小，自己包一層即可，否決）。

### 表單送出與 token 的生命週期

- token 只能用一次：每次呼叫四個 API 之後（不論成功或失敗）都呼叫 `reset()` 取得新 token。
- 送出時還沒有 token：不呼叫 API，顯示「請重新完成驗證」。
- API 回 `captcha_failed`：顯示「請重新完成驗證」並 `reset()`。訊息沿用各畫面原本顯示一般錯誤的方式（NFR-COM-08）：登入、忘記密碼、驗證碼頁顯示在表單內，註冊頁與兩處重寄按鈕用上方小提示。
- `AuthService` 的 `login`、`signup`、`resendSignup`、`forgotPassword` 多一個 `captchaToken` 參數；`AuthProvider.login` 一併傳遞。

放驗證元件的畫面：`RegisterPage`（第一步表單與送出後的重寄）、`LoginPage`（登入與「請先到信箱完成驗證」的重寄）、`ForgotPasswordPage`、`VerifyCodePage`（「重新發送」）。

### 頻率限制在 requireSession 之後依使用者計次

`requireSession` 確認使用者後呼叫 `enforceRateLimit(deps, method, path, userId)`：

| 計次類別 | 判斷方式 | 每分鐘上限（暫定） |
| --- | --- | --- |
| `heavy` | 路徑是 `/activities/import-gpx` 或 `/activities/gps` | 10 |
| `read` | 其他 GET、HEAD 請求 | 120 |
| `write` | 其他請求 | 30 |

上限放在 `ApiDeps.rateLimits`（`{ read, write, heavy }`），預設值為上表；`test:db` 的共用 app 調高到不會影響其他測試，頻率限制自己的測試另建低上限的 app。

替代方案：Upstash Redis（要新開外部帳號與套件，否決）；記在 Edge Function 記憶體（函式會同時開多份、常重開，計數不準，否決）；依 IP（見 Context，否決）。

### 次數存在 public.api_request_counts，以固定一分鐘的時間窗計算

新 migration 建立 `public.api_request_counts`（`user_id` 參照 `auth.users` 並隨帳號刪除、`bucket` 限 `read`／`write`／`heavy`、`window_start`、`request_count`，主鍵 `(user_id, bucket)`），每個使用者每類只有一列，不需要清理。表放在 public、開啟 RLS 且不加政策、撤銷 public、anon、authenticated 的權限：只有 service role 讀寫，`test:db` 也能調整 `window_start` 模擬時間窗結束（寫法同 `password_reset_codes`；`internal` 不在 API 開放的 schema，測試改不到）。

資料庫函式 `public.consume_api_quota(p_user_id uuid, p_bucket text, p_limit integer) returns integer` 以單一 `insert ... on conflict do update` 計次：時間窗已過一分鐘就從 1 重新開始，否則加 1；超過上限時回傳距離時間窗結束的秒數（1–60，無條件進位），沒超過回 0。`security definer`、`set search_path = ''`，撤銷 public、anon、authenticated 的執行權，只給 service_role，寫法同 `login_attempts`。

### 超過上限回 429 並帶 Retry-After；計次失敗時放行

`EndpointError` 加選填的 `retryAfterSec`；`app.ts` 的錯誤處理有這個值時加上 `Retry-After` 標頭。`consume_api_quota` 呼叫失敗（資料庫錯誤）時 `console.error` 並放行請求：頻率限制是防濫用的輔助，不應讓資料庫的短暫錯誤擋下所有 API。

## Implementation Contract

**行為：**

- 四個認證 API 沒帶 `captchaToken`、或 token 沒通過 Turnstile：回 400 `{ "error": { "code": "captcha_failed" } }`；不呼叫 Supabase Auth、不寄信、不改 `internal.login_attempts`。
- token 通過：四個 API 的回應與現在完全相同。
- 登入後的請求：同一使用者同一類別在一分鐘內超過上限時，回 429 `{ "error": { "code": "rate_limited" } }`，帶 `Retry-After: <1–60>`；未超過時回應不變。不同使用者、不同類別各自計算。
- 前端：四個畫面在送出前取得 token；沒有 token 或收到 `captcha_failed` 時顯示「請重新完成驗證」並重新驗證；每次呼叫後重設驗證元件。

**介面：**

- 請求 schema：`signupRequestSchema`、`resendSignupRequestSchema`、`loginRequestSchema`、`forgotPasswordRequestSchema` 加 `captchaToken?: string`。
- 錯誤代碼：`captcha_failed`（400）同時加進 `supabase/functions/_shared/errors.ts` 的 `endpointErrorStatus` 與 `src/types/api/errors.ts` 的 `errorCodeSchema`（`supabase/functions/api/app.test.ts` 會比對兩者）。
- `ApiDeps.captcha: CaptchaVerifier`、`ApiDeps.rateLimits: { read: number; write: number; heavy: number }`。
- 資料庫：`public.api_request_counts` 表與 `public.consume_api_quota(uuid, text, integer) returns integer`。
- 環境變數：Edge Function 的 `TURNSTILE_SECRET_KEY`（必要，不進 repo，由使用者在 Supabase secrets 與本機環境檔設定）與 `TURNSTILE_HOSTNAMES`（選填）；前端的 `VITE_TURNSTILE_SITE_KEY`（選填覆寫，site key 本身寫在程式裡）。
- action：`signup`、`resend_signup`、`login`、`forgot_password`，前端 render 與後端檢查用同一組常數。
- 文字：`zhTW.auth.errors.captchaFailed` = 「請重新完成驗證」。

**驗收：**

- `npm run test:db`：AC-AUTH-21（四個 API 缺 token 或 token 無效回 `captcha_failed`、沒有寄信紀錄；登入以無效 token 送錯誤密碼 5 次後，以有效 token 與正確密碼仍可登入）、AC-AUTH-22（有效 token 時四個 API 行為不變）、NFR-COM-13（低上限的 app 超過上限回 429 與 `Retry-After`；另一位使用者與另一類別不受影響）。
- `npm test`：AC-AUTH-21、AC-AUTH-22 的畫面測試（以測試替身模擬 `TurnstileWidget` 回傳或不回傳 token）；`TurnstileWidget` 本身的載入、回報與重設。
- `npm run lint`、`npm run format:check`、`npm run typecheck` 通過。

**範圍：**

- 範圍內：上述 API、資料庫、前端四個畫面、錯誤代碼、測試、`supabase/README.md` 的環境變數說明、冒煙測試帶 token。
- 範圍外：Non-Goals 列出的項目；CSP 本身的建立（#217）。

## Risks / Trade-offs

- [Cloudflare Turnstile 故障時無法註冊、登入、申請驗證碼] → 接受；`console.error` 記錄，必要時可暫時改用測試 secret 放行。登入後的 API 不受影響。
- [舊版前端（還沒重新整理的分頁）沒送 `captchaToken`，會一直收到 `captcha_failed`] → 錯誤訊息請使用者重新驗證；重新整理後即為新版。
- [每個登入後的請求多一次資料庫呼叫] → 單一 upsert，預估增加幾毫秒（未實測）；部署後以 Supabase 的函式回應時間確認仍符合 NFR-COM-09 的 p95 ≤ 1 秒。
- [固定時間窗在交界處可能短時間內通過約兩倍上限] → 上限本身是防濫用而非精確計量，可接受。
- [冒煙測試打部署環境時拿不到真正的 Turnstile token] → 冒煙測試送 `SMOKE_CAPTCHA_TOKEN`（預設 Cloudflare 測試用的 `XXXX.DUMMY.TOKEN.XXXX`），只在使用測試 secret 的環境能通過；見 Open Questions。

## Migration Plan

1. 使用者已建立 Turnstile widget（site key `0x4AAAAAAG9m3lV6pTj6dmOl`，2026-12-23）；widget 的網域清單要包含 `beta.daemon-run.app`。
2. 使用者設定 Supabase dev 專案的 Edge Function secret `TURNSTILE_SECRET_KEY`（widget 的 secret key）與 `TURNSTILE_HOSTNAMES=beta.daemon-run.app`；verify 專案與本機用 Cloudflare 測試 secret。secret 不貼到對話、不進 repo。
3. #217 合併後，CSP 的 `script-src` 與 `frame-src` 加上 `https://challenges.cloudflare.com`。
4. 合併後由 workflow 推送 migration 並重新部署 `api` 函式（`cloud-update`）。
5. 回復：還原 `api` 函式即可停用驗證與限流；`public.api_request_counts` 留著不影響其他功能。

## Open Questions

- NFR-COM-13 沒有對應的 AC 列；本 change 的 scenario 以 NFR-COM-13 開頭命名。是否要在 `docs/specs/` 補 AC，需要另外決定。
- dev 專案同時是 Vercel 部署連的環境，要用正式 secret；冒煙測試要改打使用測試 secret 的 verify 專案，還是在 dev 專案略過註冊、登入步驟，需要使用者決定。
