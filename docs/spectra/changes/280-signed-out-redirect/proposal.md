**涵蓋的規格**

- `docs/specs/01-member/auth.md`：FR-AUTH-08、FR-AUTH-14、AC-AUTH-10，以及功能說明「開啟 App」第 3 點、「登入與登出」第 3 點
- 需求來源：GitHub issue #280

## Problem

三種情況的導向和規格不符：

- 從首頁以外的頁面（例如 `/history`、`/badges`、`/profile`）登出，最後停在登入頁，不是歡迎畫面（AC-AUTH-10）。登入頁還記住登出前的頁面，換另一個帳號登入會進到前一個人的頁面。
- 未登入直接開 `/mood-calendar`，到歡迎畫面，不是登入頁，登入後也不會回到日曆（「開啟 App」第 3 點）。
- 電腦版寬度（1024px 以上）未登入直接開 `/profile`，同樣到歡迎畫面；較窄的畫面是正確的。

## Root Cause

- 登出：`LogoutDialog` 登出後導到 `/welcome`，但畫面還沒換過去時，原頁面的 `AuthGuard` 已經看到未登入，用原頁面的位置再導到 `/login` 並帶上 `state.from`，蓋掉前一次導向。`AuthGuard` 分不出「使用者自己登出」和「登入失效」。
- `/mood-calendar` 與電腦版的 `/profile`：這兩個網址是「回首頁並開視窗」，`AppLayout` 沒有確認已登入就先換成 `/`，之後 `AuthGuard` 只看到首頁，所以導到歡迎畫面。
- 現有的 `LogoutDialog.test.tsx` 用假的 AuthContext、沒有 `AuthGuard`，而且只從 `/` 開始，抓不到這個問題。

## Proposed Solution

- 登入狀態多記一件事：這次未登入是不是使用者自己按了登出。`AuthGuard` 看到是自己登出，一律導到歡迎畫面，不帶 `state.from`；登入失效、刪除帳號維持導到登入頁。再次登入後就重新計算。
- `AppLayout` 確認已登入後，才把 `/mood-calendar` 與電腦版的 `/profile` 換成首頁並開視窗；未登入時交給 `AuthGuard` 導到登入頁並記住原頁面。
- 用真的 `routes` 補測試，名稱以 AC-AUTH-10、FR-AUTH-14 開頭。

## Capabilities

- New Capabilities: 無
- Modified Capabilities: `email-auth`（登出後回到歡迎畫面；未登入開其他網址時，會開視窗的網址也導到登入頁）

## Non-Goals

- 登入失效時剛好在首頁會到歡迎畫面：維持現況，見 Open Questions。
- 刪除帳號後停在登入頁並顯示刪除日期（AC-ACC-03、AC-ACC-25）、登入失效時從一般頁面導到登入頁並記住原頁面（AC-ACC-02）：行為不變。
- 刪除沒有畫面在用的 `LogoutButton`：等使用者決定。
- 登入後回到原頁面時不保留網址參數（例如 `/profile?section=notify`）：原本就是這樣，不在這次範圍。

## Success Criteria

- 從 `/`、`/history`、`/badges`、`/profile` 登出都停在 `/welcome`；按上一頁仍是歡迎畫面，看不到紀錄，也沒有 `state.from`。
- 登出後換另一個帳號登入，進到首頁。
- 未登入開 `/mood-calendar`、電腦版 `/profile` 都到 `/login`；登入後回來分別開啟運動心情日曆與設定視窗。
- 新測試在修正前失敗、修正後通過；`npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run build`、`npm test` 通過。

## Open Questions

- 登入失效時剛好在首頁：AC-ACC-02 寫「被導回登入頁」，FR-AUTH-14 寫未登入開啟 App 顯示歡迎畫面，兩者不一致，要由團隊決定。這次維持現況（歡迎畫面）。
- 「開啟 App」第 3 點沒有對應的 AC 編號，spec 的 Scenario 與測試先用 FR-AUTH-14 開頭；要不要補 AC 由團隊決定。

## Impact

- 跨模組影響：
  - 會員：登出與未登入的導向。
  - 紀錄查閱：運動心情日曆的網址未登入時改到登入頁，已登入時不變。
  - 運動紀錄、紀錄編修、通知、徽章：無。
- Affected code:
  - Modified: src/features/user/authContext.ts, src/features/user/components/auth/AuthProvider.tsx, src/features/user/components/auth/AuthGuard.tsx, src/app/AppLayout.tsx, src/app/router.test.tsx, src/app/settingsLayout.test.tsx, src/features/user/hooks/useAuth.test.tsx, src/features/user/components/auth/LogoutButton.test.tsx
