## 1. 通知內容

- [x] 1.1 `accountSecurityContent`：新增 `access_key_revoked`、`access_key_expiring`；驗證：`accountSecurityEmail.test.ts`（內容只有名稱、時間、裝置，沒有金鑰）

## 2. 撤銷通知

- [x] 2.1 `revokeAccessKey` 撤銷成功後呼叫 `notifyAccountSecurity`，`DELETE /me/access-keys/{id}` 傳入 deps 與本人；驗證：`routes/accessKeys.test.ts`（成功發通知、不存在或不是本人不發）

## 3. 到期提醒

- [x] 3.1 `_shared/accessKeyExpiry.ts`：`runAccessKeyExpiryReminders`（3 天內到期、只發 App 內、`dedupeKey` 一次、短期限不提醒、單把失敗不影響其他）；驗證：`accessKeyExpiry.test.ts`
- [x] 3.2 `deps.jobs.runAccessKeyExpiryReminders` 與 `POST /internal/jobs/access-key-expiry`；驗證：`app.test.ts`（沒帶或帶錯密鑰被拒、帶對時執行）
- [x] 3.3 migration `20261226010000_schedule_access_key_expiry.sql`（每天 01:00 UTC）與 `supabase/README.md` 排程表

## 4. 收尾

- [ ] 4.1 `tsc`、lint、format:check、build 與完整測試通過
- [ ] 4.2 排程 migration 在 dev 專案套用後，手動呼叫 `access-key-expiry` 路由確認回傳（需使用者套用 migration，並已設定 Vault）
