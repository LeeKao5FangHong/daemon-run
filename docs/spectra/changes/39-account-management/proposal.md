## 涵蓋的規格

- `docs/specs/01-member/account.md`：FR-ACC-01..03、NFR-ACC-01、02、AC-ACC-01..04（前端部分）
- `docs/specs/shared/nfr-common.md`：NFR-COM-05、06、08、11

Issue：#39

## Why

使用者要能自己修改密碼、刪除帳號，並在待刪除期間反悔（FR-ACC-01..03）。後端 API 已在 #70 完成（`PUT /me/password`、`POST /me/deletion`、`DELETE /me/deletion`），前端還沒有任何畫面。另外，目前其他 API 回「未登入」時 App 不會回到登入頁，AC-ACC-02（其他裝置改密碼後被導回登入頁）做不到。

## What Changes

- 在設定（`/profile`）的帳號設定區塊 `AccountSettings` 加入修改密碼與刪除帳號（#114 把設定改成區塊，#115 同步規格）。
- 新增 `ChangePasswordForm`：目前密碼、新密碼、確認新密碼，新密碼沿用註冊的密碼規則與 `PasswordRuleList`；目前密碼錯誤時顯示錯誤（FR-ACC-01、NFR-ACC-01、AC-ACC-01）。
- 新增 `DeleteAccountDialog`（說明 30 天待刪除期）與共用的 `ConfirmPasswordDialog`（重新輸入密碼）；確認後自動登出，登入頁顯示「帳號將於某月某日刪除」（FR-ACC-02、AC-ACC-03）。
- 新增 `PendingDeletionNotice`：待刪除期間登入後顯示提示與「取消刪除」，取消後帳號恢復（FR-ACC-03、AC-ACC-04）。
- 新增 Hook `useAccount`（修改密碼、申請與取消刪除）與 `accountApi` 介面、HTTP 實作。
- 任何 API 回「未登入」時清除登入狀態，`AuthGuard` 導回登入頁（NFR-ACC-02、AC-ACC-02）。
- 介面文字放在 `src/locales/zh-TW.ts`（NFR-COM-11）。

## Non-Goals

寫在 design.md 的「Goals / Non-Goals」。

## Capabilities

### New Capabilities

- `account-management`：修改密碼、申請刪除帳號與取消刪除，以及登入失效時回到登入頁（FR-ACC-01..03、NFR-ACC-01、02）

### Modified Capabilities

（無）

## Impact

- 程式：`src/features/user/`（新元件、`useAccount`、`api`）、`src/app/providers.tsx`（全域處理未登入）、`src/locales/zh-TW.ts`。不另外新增路由，入口是設定頁與電腦版的設定視窗。
- 跨模組影響：
  - 會員：本模組。
  - 運動紀錄、紀錄查閱、紀錄編修、徽章、通知：**任何畫面**的 API 回「未登入」都會回到登入頁（原本會停在錯誤畫面）。行為變得一致，不需要各模組修改。
  - 通知：密碼變更與刪除申請的通知信由後端寄出（#40），前端不處理。
- 相依：#96（登入頁提示 `LoginNotice`、`AuthGuard`）、#100（`useProfile` 讀 `deletionRequestedAt`）。本分支以這兩個分支為基礎，兩者合併到 dev 後才開 PR。
