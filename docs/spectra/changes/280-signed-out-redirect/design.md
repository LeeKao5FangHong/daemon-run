## Context

登入狀態存在 Query 快取，由 `AuthProvider` 提供給 `useAuth`；`AuthGuard` 依登入狀態與目前位置決定導向。登出、刪除帳號、登入失效三種情況都用同一個 `clearSignedInData` 設成未登入，`AuthGuard` 看不出差別。

React Router 更新畫面的優先順序比登入狀態低，所以登出後即使先呼叫 `navigate('/welcome')`，`AuthGuard` 仍會先以舊的位置重新渲染一次，並執行自己的導向。實際的導向順序是 `/welcome` → `/login`（帶 `state.from`）。

`AppLayout` 對 `/mood-calendar` 與電腦版 `/profile` 的處理是「換成首頁並開視窗」，在登入狀態確認前就執行。

## Goals / Non-Goals

**Goals:**

- 使用者自己登出後一律到歡迎畫面，不留下前一個人的頁面，按上一頁也一樣。
- 未登入時，會開視窗的網址和其他頁面一樣導到登入頁，登入後回到原頁面。

**Non-Goals:**

- 不改登入失效與刪除帳號的導向。
- 不改 `docs/specs/`，不處理 AC-ACC-02 與 FR-AUTH-14 的不一致。
- 不刪除 `LogoutButton`。

## Decisions

### 由 AuthProvider 記住使用者自己登出

`AuthContextValue` 加上 `hasLoggedOut`。`logout` 在 API 成功後先設為 `true`，再清掉登入狀態；只要又有使用者登入（不論從登入頁或驗證信），就設回 `false`。重新整理後從 `false` 開始，所以登出後另外開網址，仍依「開啟 App」第 3 點到登入頁。

考慮過的做法：

- 只調整 `LogoutDialog` 的順序或改用同步導向：結果取決於 React 與 Router 更新的先後，而且按上一頁仍會帶 `state.from` 到登入頁。
- 比照刪除帳號的提示用模組變數：渲染時讀模組變數，畫面不會跟著更新，也要自己處理何時清掉。
- 用另一個 Query key 存：登入狀態以外的畫面狀態不屬於伺服器資料。

### AuthGuard 對自己登出的情況一律導到歡迎畫面

未登入時，位置是首頁或 `hasLoggedOut` 為 `true` 就導到歡迎畫面，不帶 `state`；其餘維持導到登入頁並帶 `state.from`。`LogoutDialog` 原本的 `navigate(WELCOME_PATH)` 保留，因為版面內也有不守門的頁面（`/components`）。

### AppLayout 確認已登入才把網址換成首頁

判斷 `/mood-calendar` 與電腦版 `/profile` 時加上「已登入」條件。未登入或還在確認登入狀態時不換網址、不開視窗，由 `AuthGuard` 處理。

## Implementation Contract

- 行為：
  - 從任何需要登入的頁面登出，最後停在 `/welcome`，`location.state` 為空；之後按上一頁仍停在 `/welcome`，`location.state` 為空。
  - 未登入開 `/mood-calendar`，或在 1024px 以上開 `/profile`，停在 `/login`，`state.from.pathname` 是原網址；登入後網址是 `/`，並開啟運動心情日曆或設定視窗。
  - 已登入開這兩個網址：網址換成 `/` 並開啟對應視窗，與現在相同。
- 介面：`AuthContextValue` 新增 `hasLoggedOut: boolean`，表示這次開啟 App 後使用者自己登出，而且還沒有再登入。
- 失敗情況：登出 API 失敗時 `hasLoggedOut` 維持 `false`，留在原頁面並顯示既有的錯誤提示。
- 驗收：`src/app/router.test.tsx` 用真的 `routes` 與 `Providers` 驗證上述行為；`src/features/user/hooks/useAuth.test.tsx` 驗證 `hasLoggedOut` 的變化；瀏覽器用打包結果走一次。
- 範圍：只動登入狀態、守門與版面對這兩個網址的處理。登入頁、歡迎頁、`docs/specs/`、`src/app/router.tsx` 不在範圍內。

## Risks / Trade-offs

- [登出後沒有重新整理，按瀏覽器上一頁到其他頁面時會到歡迎畫面而不是登入頁] → 這是 AC-AUTH-10 要的結果。
- [`settingsLayout.test.tsx` 的電腦版設定測試原本沒有登入也能開視窗] → 改成先登入再開，測試內容不變。
