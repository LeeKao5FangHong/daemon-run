## Context

- 後端 API（#70，`supabase/functions/api/routes/account.ts`）：
  - `PUT /me/password`（`currentPassword`、`newPassword`）：成功 204，目前裝置換發新 Cookie，其他裝置失效；目前密碼錯誤回 `invalid_password`。
  - `POST /me/deletion`（`password`）：回 `deletionRequestedAt`、`deletionScheduledAt`（申請後 30 天），並清掉 Cookie、登出所有裝置；密碼錯誤回 `invalid_password`。
  - `DELETE /me/deletion`：回 `{ cancelled }`。
  - 待刪除狀態在個人資料 `deletionRequestedAt`（`GET /me/profile`），登入回應 `CurrentUser` 沒有這個欄位。
- #96 提供登入頁上方提示（router state `LoginNotice`）、`AuthGuard`、`PasswordInput`、`PasswordRuleList`、`passwordSchema`。#100 提供 `useProfile`。
- 帳號設定頁目前沒有確認過的設計稿（Penpot「A 註冊登入、帳號延伸」頁要再確認）。依使用者決定，沒有設計稿先用暫定版面。

## Goals / Non-Goals

**Goals**

- 修改密碼、申請刪除、取消刪除三個流程的畫面、驗證與 API 串接。
- 任何 API 回「未登入」都回到登入頁（AC-ACC-02）。

**Non-Goals**

- 期滿永久刪除與刪除滿 30 天紀錄的清除（FR-ACC-04、NFR-ACC-03、AC-ACC-05）：後端每日排程（pg_cron），誰負責待站立會議確認；不在這個 change。
- 通知信（密碼變更、刪除申請）：後端與 #40。
- 時間紀錄（NFR-ACC-04）：後端。
- 匯出資料（FR-ACC-05）：第二階段。修改信箱：MVP 不做。
- 入口：#114 把個人資料頁改成「設定」（`/profile`，電腦版是視窗），帳號設定是第一個區塊；修改密碼與刪除帳號直接放進這個區塊，不另外新增 `/account`（2026-12-15 依組員建議改）。

## Decisions

### 帳號 API 放在 features/user 的 accountApi

照 API 分層新增 `src/features/user/accountApi.ts`（介面）與 `accountApi.http.ts`（實作）：`changePassword`、`requestDeletion`、`cancelDeletion`。和 `userApi`（個人資料）分開，因為錯誤處理與成功後的動作不同。`useAccount` 只呼叫介面，測試用 `vi.spyOn(accountApi, …)`。

### 修改密碼直接在表單輸入目前密碼

`ChangePasswordForm` 第一欄就是「目前密碼」，不另外跳 `ConfirmPasswordDialog`，少一次彈窗。新密碼用註冊的 `passwordSchema` 與 `PasswordRuleList`，另外檢查新密碼不能和目前密碼相同（規格沒寫，見 Open questions）。成功後清空表單並顯示「密碼已更新」（暫定）。`invalid_password` 時「目前密碼」欄標紅並顯示錯誤，其他欄位保留。

### 刪除帳號：先說明，再輸入密碼

按「刪除帳號」先開 `DeleteAccountDialog`，說明 30 天內登入可取消；按「繼續」開 `ConfirmPasswordDialog` 輸入密碼。成功後後端已清 Cookie，前端照登出的方式清除快取（`authKeys.session()` 設為 null、移除其他查詢），由 `AuthGuard` 導到 `/login`，登入頁顯示「帳號將於 M 月 D 日刪除」，日期依使用者時區格式化 `deletionScheduledAt`。

提示不放在 `location.state`：頁面自己換頁時，登出狀態還沒傳到 `AuthGuard`（React Query 下一輪才通知），登入頁會被當成已登入導回首頁。改成 `setPendingLoginNotice` 暫存，登入頁讀 `location.state` 或暫存的提示，讀過就清掉。

### 待刪除提示放在 App 版面

`PendingDeletionNotice` 放在 `AppLayout`（登入後的版面），讀 `useProfile().profile?.deletionRequestedAt`，不為 null 時在畫面底部固定顯示提示與「取消刪除」（放上方會擋住頁首的返回與選單）。取消成功後把個人資料快取的 `deletionRequestedAt` 設為 null，提示消失，並顯示「已取消刪除」（暫定）。待刪除期間其他功能照常可用（後端沒有擋），規格也沒有要求擋。

### 未登入時全域清除登入狀態

在 `providers.tsx` 的 `QueryClient` 加上 `QueryCache` 與 `MutationCache` 的 `onError`：錯誤是 `ApiError` 且 code 為 `unauthorized` 時，把 `authKeys.session()` 設為 null。`AuthGuard` 看到未登入就導到登入頁，並記住原頁面。不在 `apiClient` 裡處理，因為 `apiClient` 不認識 Query 快取。`/auth/session` 本身回未登入時已回傳 null，不受影響。

## Implementation Contract

| 項目 | 規則 |
| --- | --- |
| 修改密碼送出 | `{ currentPassword, newPassword }`；確認密碼只在前端檢查 |
| 目前密碼錯誤 | 「目前密碼」欄下方顯示「目前密碼錯誤」（暫定），不清空其他欄位（AC-ACC-01） |
| 刪除帳號成功 | 清除登入狀態 → `/login`，上方提示「帳號將於 M 月 D 日刪除」（AC-ACC-03） |
| 刪除時密碼錯誤 | 對話框內顯示「密碼錯誤」（暫定），對話框不關 |
| 取消刪除 | `DELETE /me/deletion` 成功後提示消失（AC-ACC-04） |
| 未登入 | 任何 API 回 `unauthorized` → 清除登入狀態 → `AuthGuard` 導到 `/login`（AC-ACC-02） |
| 載入與錯誤 | 送出中按鈕停用並顯示送出中；網路或其他錯誤以一般用語提示，不顯示錯誤碼（NFR-COM-08） |

## Risks / Trade-offs

- 本分支以 #96、#100 為基礎：兩者有修改時要 merge 進來；兩者合併到 dev 前不能開 PR。
- 全域未登入處理會影響所有模組：原本停在錯誤畫面的地方改成回登入頁。在 PR 說明並通知組員。

## Open Questions

1. 新密碼能不能和目前密碼相同？規格沒寫；暫定不行，顯示「新密碼不能和目前密碼相同」。
2. 帳號設定頁的設計稿：Penpot「A 註冊登入、帳號延伸」頁要確認有沒有帳號設定、刪除帳號的畫面；沒有就用暫定版面。
3. 期滿永久刪除（pg_cron）由誰做：#39 的 In scope 有寫，但屬於後端，待站立會議確認。
