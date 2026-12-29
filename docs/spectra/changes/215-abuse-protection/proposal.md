## Why

涵蓋的規格：`docs/specs/01-member/auth.md` 的 NFR-AUTH-07、AC-AUTH-21、AC-AUTH-22，`docs/specs/shared/nfr-common.md` 的 NFR-COM-13，以及 `docs/specs/shared/api-errors.md` 的 `captcha_failed`、`rate_limited`。需求來源為 GitHub issue #215 第二部分，規格在 PR #227 補上（撰寫本 change 時尚未合併，假設照該 PR 通過）。

目前只有登入與重設密碼有次數限制：註冊、重寄驗證信、申請忘記密碼驗證碼可以被腳本大量呼叫，把 Resend 免費方案每日 100 封的額度刷完，讓真正的使用者收不到驗證信與驗證碼；登入後的一般 API（列表、搜尋、匯入）也沒有任何頻率限制，登入的人可以用腳本大量讀寫。

## What Changes

- 註冊、重寄驗證信、登入、申請忘記密碼驗證碼四個 API 要求附上 Cloudflare Turnstile 的驗證結果，由 api 函式向 Turnstile 確認；缺少或沒通過時回 400 `captcha_failed`，不寄信、不計入登入失敗次數（NFR-AUTH-07、AC-AUTH-21、AC-AUTH-22）。
- 註冊第一步、登入頁、忘記密碼頁，以及「重寄驗證信」「重新發送」驗證碼的畫面加上機器人驗證元件 `TurnstileWidget`；驗證沒通過時顯示「請重新完成驗證」並重新驗證。
- 新增錯誤代碼 `captcha_failed`（前後端錯誤代碼清單同步）。
- 登入後的 API 依使用者帳號計次：每分鐘讀取 120 次、一般寫入 30 次、GPX 匯入與 GPS 上傳 10 次；超過時回 429 `rate_limited` 並帶 `Retry-After`（NFR-COM-13）。次數存在資料庫。
- 寄信額度只記錄評估結果（已寫在 auth.md），不寫程式。

## Non-Goals (optional)

見 design.md 的 Goals / Non-Goals。

## Capabilities

### New Capabilities

（無）

### Modified Capabilities

- `auth-api`: 註冊、重寄驗證信、登入、申請忘記密碼驗證碼要先通過 Turnstile 驗證；沒通過回 `captcha_failed`，不寄信、不計入登入失敗。
- `email-auth`: 註冊、登入、忘記密碼畫面與重寄、重新發送按鈕加上機器人驗證，沒通過時提示重新驗證。
- `api-gateway`: 登入後的請求依使用者帳號限制每分鐘次數，超過回 429 `rate_limited` 並帶 `Retry-After`。

## Impact

- 跨模組影響：
  - 會員：註冊、登入、忘記密碼畫面加驗證元件 → 需處理（本 change）。帳號設定的修改密碼、刪除帳號 → 不需處理（不加驗證，但受頻率限制）。
  - 運動紀錄、紀錄查閱、紀錄編修、通知、徽章：各自的 API 受頻率限制，請求與回應格式不變；正常操作碰不到上限 → 不需處理。
- 受影響的程式：supabase/functions/api/routes/auth.ts、supabase/functions/api/services/auth.ts、supabase/functions/api/deps.ts、supabase/functions/api/session.ts、supabase/functions/api/app.ts、supabase/functions/_shared/errors.ts、新的 migration（頻率限制計次表）、src/types/api/auth.ts、src/types/api/errors.ts、src/lib/auth.ts、src/lib/auth.http.ts、src/features/user/components/auth/ 底下的註冊、登入、忘記密碼、驗證碼頁與表單、src/locales/zh-TW.ts、supabase/tests/helpers/api.ts、supabase/tests/auth.test.ts、supabase/README.md。
- 外部系統：Cloudflare Turnstile（需要建立 site key 與 secret key；secret 放 Edge Function secrets，site key 放前端環境變數，都不進 repo）。
- API：四個認證 API 的請求多一個選填欄位 `captchaToken`（向下相容的新增欄位，但缺少時會回 `captcha_failed`，舊版前端無法再使用這四個 API）；所有登入後的 API 多一種 429 回應。
- 相依：#217 的 CSP 要放行 `challenges.cloudflare.com` 的 script 與 frame。
