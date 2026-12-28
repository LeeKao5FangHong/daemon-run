## 涵蓋的規格

- `docs/specs/05-notification/notification.md`：FR-NOTI-06（帳號安全信的部分）、FR-NOTI-10、NFR-NOTI-01（即時類通知信）、NFR-NOTI-03；AC-NOTI-09..12；「帳號安全通知」一節與 KnownDevice（本分支同一個 PR 修改規格）
- `docs/specs/01-member/auth.md`：FR-AUTH-10
- `docs/specs/01-member/account.md`：FR-ACC-01（修改後的通知）、FR-ACC-02、AC-ACC-03（通知信）
- `docs/specs/shared/nfr-common.md`：NFR-COM-10（通知時間依使用者時區）、NFR-COM-11（含通知信範本）

## Why

#40 的第一部分。修改密碼、重設密碼、申請刪除帳號與新裝置登入時，使用者目前收不到任何通知：後端只有 Supabase Auth 透過 SMTP 寄驗證信與忘記密碼驗證碼，自己的 API 沒有寄信的程式，`account_security` 類型也沒有任何地方建立。帳號被別人改密碼或登入時，本人需要立刻知道。

## What Changes

- 後端新增寄信模組：呼叫 Resend API，寄件地址沿用 #111 的 `noreply@daemon-run.app`；沒有 `RESEND_API_KEY` 時只記錄不寄（本機與測試）。
- 通知信範本用 React Email 撰寫（新增套件 `@react-email/components`、`@react-email/render`，使用者 2026-12-20 同意），繁體中文，外觀照 #27 設計稿。
- 帳號安全通知（App 內與信箱）：修改密碼、重設密碼成功、申請刪除帳號、新裝置登入時各發一則；不可關閉、不受勿擾時段與 24 小時上限影響、不附退訂。
- 新裝置判斷：登入成功時以長期的裝置 Cookie 識別瀏覽器，後端存雜湊（新資料表 `internal.known_devices`）；註冊後第一次登入、帳號還沒有已知裝置時不發。
- 寄信或建立通知失敗不讓原本的操作失敗（密碼已改、帳號已進入待刪除）。

## Non-Goals

- 每週摘要、排程與退訂（#40 第二部分，另一個 PR）
- 運動提醒、本週目標提醒（FR-NOTI-08，後續）
- 裝置管理畫面（列出、登出某個裝置；後續版本）
- 期滿後的永久刪除排程（不在 #40）

## Capabilities

### New Capabilities

- `account-security-notification`: 帳號安全通知的觸發、內容與管道，包含新裝置判斷與通知信寄送

### Modified Capabilities

無。已封存的系統行為紀錄目前沒有通知相關的 spec；通知建立的 spec 在尚未封存的 37-notification-center。

## Impact

跨模組影響：

- 會員：登入、驗證信箱後登入、修改密碼、重設密碼、申請刪除帳號的後端流程各加一個呼叫點；登入回應多寫一個裝置 Cookie
- 通知：沿用 #37 的 `createNotification` 建立 App 內通知，帳號安全類型的預設管道維持 App 內與信箱
- 運動紀錄、紀錄查閱、紀錄編修、徽章：無

影響的程式：

- 後端：`supabase/functions/_shared/`（寄信、範本、帳號安全通知）、`api/deps.ts`（新增寄信依賴）、`api/session.ts`（裝置 Cookie）、`api/services/auth.ts`、`api/services/account.ts`、`api/routes/auth.ts`
- 資料：新 migration 建立 `internal.known_devices` 與登記裝置的資料庫函式
- 設定：`api/deno.json` 加入 React 與 React Email、啟用 JSX；`tsconfig.node.json` 納入 `.tsx`；Edge Function 需設定 `RESEND_API_KEY` secret
- 文件：`docs/conventions/react-patterns.md`「套件」表、`supabase/README.md`「寄信」

## Open questions

1. Deploy dev 的 workflow 目前只把 `RESEND_API_KEY` 用在 Auth 的 SMTP；Edge Function 的 secret 要怎麼設定（workflow 自動 `secrets set`，或手動一次），需和 boolenboom 確認
2. Resend 免費方案每天 100 封，與驗證信共用；Demo 前需評估用量
