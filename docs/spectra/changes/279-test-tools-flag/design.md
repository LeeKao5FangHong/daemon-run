## Context

前端只有兩處會依環境改變：選單的「元件展示」看 `import.meta.env.DEV`，GPX 重播另外看 `VITE_ENABLE_GPS_REPLAY`。首頁的「測試」鈕、計時畫面的兩個測試鈕與 `/components` 路由都沒有判斷，`LiveRecordPage` 還有一個測試規定部署版也要顯示。

後端的測試 API（`/api/v1/test/*`）由 Edge Function secret `ENABLE_TEST_ENDPOINTS` 控制，值為 `true` 才註冊路由，已有測試。

beta（`dev` 分支部署）是測試環境，要保留測試功能。正式環境的部署分支與 Supabase 專案仍在「待討論」。

## Goals / Non-Goals

**Goals:**

- 沒有做任何設定的建置，就看不到也用不到測試功能
- 所有前端的測試功能由同一個開關控制，之後新增測試功能時沿用
- 開發伺服器與 E2E（用開發伺服器執行）不用做任何設定，行為不變

**Non-Goals:**

- 不改後端程式；`ENABLE_TEST_ENDPOINTS` 已符合 NFR-COM-14
- 不決定正式環境的部署方式（`docs/conventions/README.md`「待討論」）
- 不處理 API 文件頁 `/api-docs`：它是說明文件，不是測試功能
- 不替電腦版首頁空出來的那一格補新捷徑；FR-HOME-06 的捷徑只有五個
- 不改選單的「元件展示」：只在開發環境顯示的行為維持不變

## Decisions

### 用建置時的環境變數判斷，不看網址

開關是 `VITE_ENABLE_TEST_TOOLS`，在建置時寫進程式。`import.meta.env.DEV` 時一律開。

沒有採用的做法：依 `location.hostname` 判斷。換網域、PR 預覽站的網址或之後包成 Capacitor App（網址是 `localhost`）時會判斷錯，而且判斷錯的方向可能是在正式版開放。

### 開關是模組層級的布林常數

`src/lib/testTools.ts` 匯出 `isTestToolsEnabled`。放在 `lib/` 是因為 `app/` 與 `features/record/` 都要用，而且與 React 無關。

用常數而不是函式：Vite 建置時把它換成固定的 `true` 或 `false`，打包工具可以把用不到的程式一併去掉；`router.tsx` 的路由表也在載入時就決定。測試以 `vi.mock` 替換這個模組。

### 關閉時不註冊元件展示頁的路由

開關關閉時路由表沒有 `/components`，由既有的 `*` 路由顯示找不到頁面。不另外做「沒有權限」的畫面，正式站的使用者不需要知道有這一頁。

### 電腦版捷徑留空一格

電腦版的功能捷徑是三欄兩列，最後一格是「測試」鈕。關閉時不放任何元素，其他五格的位置與大小不變（使用者決定）。

### GPX 重播併入同一個開關

移除 `VITE_ENABLE_GPS_REPLAY`，不保留相容。這個變數目前沒有任何部署在用（beta 的打包結果沒有重播的程式），留兩個開關只會多一個漏關的地方。

## Implementation Contract

**行為**

| 功能 | 開關開啟 | 開關關閉 |
| --- | --- | --- |
| 首頁「測試」鈕 | 手機版左上角、電腦版捷徑最後一格 | 都沒有；電腦版那一格留空，手機版最後一格仍是「商店」 |
| 計時畫面「測試時段」「測試：＋10 分鐘」 | 顯示 | 不顯示；背景時段照目前時間 |
| `/components` | 元件展示頁，不需要登入 | 找不到頁面 |
| `?replay=<檔名>` | 重播 GPX | 忽略參數，用瀏覽器定位；也不讀先前記在 sessionStorage 的重播設定 |

**介面**

- `src/lib/testTools.ts` 匯出 `isTestToolsEnabled: boolean`
- 環境變數 `VITE_ENABLE_TEST_TOOLS`：只有字串 `true` 視為開啟；沒有設定、空字串、`false`、`TRUE`、`1` 都是關閉

**失敗情況**：設定錯誤時一律關閉，不顯示錯誤。

**驗收**

- 單元與元件測試涵蓋上表的關閉狀態，既有測試涵蓋開啟狀態
- 分別以開關關閉、開啟執行 `vite build`，用 `vite preview` 在瀏覽器確認首頁與 `/components`

**範圍**

- 範圍內：上表四項、`.env.example`、`supabase/README.md`
- 範圍外：後端程式、`/api-docs`、選單的「元件展示」、正式環境的部署設定

## Risks / Trade-offs

- [beta 沒有先設定變數就合併，測試功能會消失] → PR 描述與 `supabase/README.md` 寫明要先設定；補設定後重新部署即可恢復，不影響資料
- [正式站沿用同一個 Vercel 專案時帶到 beta 的設定] → `supabase/README.md` 寫明正式站不可設定，並列為上線前的檢查項
- [之後新增的測試功能忘了接開關] → `src/lib/testTools.ts` 的註解與 `supabase/README.md` 寫明所有測試功能都要用這個開關

## Migration Plan

1. 規格 PR #278 合併
2. 在 Vercel 替 beta 與 PR 預覽站設定 `VITE_ENABLE_TEST_TOOLS=true`
3. 合併程式 PR，beta 重新部署後確認測試功能還在

要還原時 revert 這個 PR 即可，沒有資料變更。
