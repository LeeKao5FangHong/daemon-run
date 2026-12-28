## Why

#247 建立金鑰時會發安全通知，撤銷時沒有。攻擊者借到登入狀態撤銷使用者正在用的金鑰，使用者只會發現工具突然失效；金鑰到期前也沒有提醒，工具會在無預警下失效。需要補齊撤銷與到期的通知。

規格（`docs/specs/`）的個人存取金鑰全部為「暫定」（由 #254 補）。

## What Changes

- 撤銷通知：撤銷成功後沿用 `notifyAccountSecurity` 寄信並發 App 內安全通知，新增種類 `access_key_revoked`（名稱、時間、裝置，不含金鑰）。`revokeAccessKey` 改成接收 `deps` 與本人身分；不存在或不是本人的金鑰回 `not_found`，不發通知；通知失敗只記錄，不影響撤銷
- 到期提醒：新增種類 `access_key_expiring`，金鑰到期前 3 天發一則 App 內安全通知（不寄信）。排程為 `POST /internal/jobs/access-key-expiry`（`runAccessKeyExpiryReminders`），pg_cron 每天 01:00 UTC（台北 09:00）呼叫，migration `20261226010000_schedule_access_key_expiry.sql`
- 每把金鑰只提醒一次：用 `dedupeKey = access_key_expiring:<金鑰 id>`，排程重跑不會重複；不過期的金鑰沒有到期日，不會被選到
- 有效期限不超過 3 天的金鑰（1、3 天）不提醒：建立當下就在提醒範圍內，提醒只是打擾
- 測試：通知文字、撤銷通知（成功、失敗）、排程路由的授權與結果、到期提醒（範圍、一次、短期限、單把失敗）

## Decisions

- **到期提醒只發 App 內**：帳號安全通知預設 App 內加信箱，這裡用 `channelsOverride: ['in_app']` 限制，避免每天寄信打擾；信箱管道留待之後依使用回饋決定
- **用 `dedupeKey` 而不是在 `access_keys` 加欄位**：不改資料表，通知資料表原本就有唯一限制；通知 90 天後清除，但金鑰最長 90 天、提醒在到期前 3 天，清除前金鑰已到期
- **排程每天一次**：提醒窗口是 3 天，一天內任何時間發都來得及；失敗隔天再試
- **到期當天不再提醒**：只提醒一次，到期後金鑰已失效，使用者看到 401 就會知道

## Non-Goals

- 金鑰使用異常的警示、到期提醒寄信、可關閉通知的設定（帳號安全通知依規格不可關閉）

## Impact

- 影響檔案：`supabase/functions/_shared/{accessKeyExpiry.ts,email/accountSecurityContent.ts}`、`supabase/functions/api/{deps.ts,routes/{accessKeys,jobs}.ts,services/accessKeys.ts}`、`supabase/migrations/`、`supabase/README.md`
- 跨模組：notify（新增通知種類與排程）。與每週摘要排程分開（不同路由與時間），不共用寄信名額（到期提醒不寄信）
- 部署順序：先部署 api 函式，再套用排程 migration（排程呼叫的路由要先存在）；Vault 的 `jobs_base_url`、`jobs_secret` 已設定的環境不用另外設定
- 依賴 #251 的分支（同樣改 `services/accessKeys.ts`、`routes/accessKeys.ts`）
- Affected specs: none
