## Why

涵蓋的規格：`docs/specs/01-member/auth.md` 的 FR-AUTH-03、FR-AUTH-06、FR-AUTH-09、AC-AUTH-05、AC-AUTH-06、AC-AUTH-11、AC-AUTH-17、NFR-AUTH-06，以及 `docs/specs/05-notification/notification.md` 的 NFR-NOTI-03。需求來源為 GitHub issue #111。

驗證信與忘記密碼驗證碼信目前由 Supabase 內建寄信服務送出：每小時只寄 2 封、只寄得到專案成員的信箱，而且免費方案不能套用 `supabase/templates/` 的範本，所以雲端專案寄出的驗證連結回不到前端、驗證碼信也不顯示 6 位數。範本的連結又以 `site_url`（`http://localhost:5173`）為基底，在 `https://daemon-run.vercel.app` 註冊的人點連結會開到 localhost。註冊必須先驗證信箱，這兩個問題讓雲端版的註冊流程走不完。

## What Changes

- Supabase Auth 改用自訂 SMTP，經由 Resend（`smtp.resend.com`）寄出驗證信、重寄的驗證信與忘記密碼驗證碼信；API 金鑰以環境變數 `RESEND_API_KEY` 提供，不進 repo。SMTP 只設定在雲端專案（`config.toml` 的 `[remotes.dev]`、`[remotes.verify]`），本機 `supabase start` 仍寄到本機測試信箱。
- 寄件地址改為專案自己的網域 `noreply@daemon-run.app`，寄件人名稱「daemon run」；網域 `daemon-run.app` 設定 SPF、DKIM、DMARC（NFR-NOTI-03）。
- 取消 `supabase/config.toml` 中驗證信與驗證碼信範本設定的註解並推送到雲端專案，兩封信改用 `supabase/templates/confirmation.html`、`recovery.html`。
- 調高 Supabase Auth 每小時寄信上限（`[auth.rate_limit]` 的 `email_sent`，目前 2）。
- 驗證連結改為回到使用者送出註冊（或重寄）時所在的前端網址；不在允許清單內的網址改用 `site_url`。
- `supabase/README.md` 更新寄信服務、範本與金鑰設定的說明。

## Non-Goals (optional)

見 design.md 的 Goals / Non-Goals。

## Capabilities

### New Capabilities

（無）

### Modified Capabilities

- `auth-api`: 驗證連結回到送出註冊或重寄時的前端網址；驗證信與驗證碼信由專案的寄信網域寄出，任何信箱都收得到。

## Impact

- 跨模組影響：
  - 會員：註冊、重寄驗證信、忘記密碼的前端畫面 → 不需處理。
  - 通知：#40 的帳號安全信、每週摘要 → 需處理 → #40 沿用本 change 的 Resend 帳號、寄信網域與 `RESEND_API_KEY`。
  - 運動紀錄、紀錄查閱、紀錄編修、徽章：無。
- 受影響的檔案：supabase/config.toml、supabase/templates/confirmation.html、supabase/functions/api/deps.ts、supabase/functions/api/services/auth.ts、supabase/functions/api/session.ts、supabase/functions/api/forwarding.test.ts、supabase/tests/helpers/api.ts、supabase/tests/auth.test.ts、supabase/README.md。
- 外部系統：Resend 帳號與網域驗證、寄信網域的 DNS 記錄、Supabase 雲端專案（dev 與驗證用專案）的 Auth 設定。
- API：`POST /api/v1/auth/signup`、`POST /api/v1/auth/signup/resend` 的請求與回應格式不變。
