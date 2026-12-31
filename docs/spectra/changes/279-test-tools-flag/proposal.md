涵蓋的規格：`docs/specs/shared/nfr-common.md` 的 NFR-COM-14（測試功能只在測試環境開放），引用它的功能頁為 `docs/specs/03-record-view/home.md` 與 `docs/specs/02-activity/recording.md`。NFR-COM-14 由規格 PR #278 新增，這個 change 的程式 PR 在它之後合併。

## Why

首頁的「測試」鈕、計時畫面的「測試時段」與「＋10 分鐘」鈕、元件展示頁 `/components` 在所有環境都看得到，沒有依環境關閉的機制。之後從 `main` 部署正式站時，一般使用者會看到這些功能，還能用「＋10 分鐘」灌運動時間；後端分不出這種時間是不是真的，所以只關後端 API 不夠。

## What Changes

- 前端新增一個建置時的開關 `VITE_ENABLE_TEST_TOOLS`：開發伺服器一律開，其他建置預設關，值為 `true` 才開
- 開關關閉時，首頁沒有「測試」鈕；手機版左上角不顯示，電腦版功能捷徑右下角那一格留空
- 開關關閉時，計時畫面沒有「測試時段」與「＋10 分鐘」鈕
- 開關關閉時，`/components` 視為不存在的網址，顯示找不到頁面
- **BREAKING**：GPX 重播的 `VITE_ENABLE_GPS_REPLAY` 移除，改用同一個開關。beta 設定開關後會多出 GPX 重播，目前 beta 上是關的
- `.env.example` 與 `supabase/README.md` 補上前端、後端兩個開關的說明

後端的測試 API 已由 `ENABLE_TEST_ENDPOINTS` 控制且預設關閉，已符合 NFR-COM-14，這次只把行為記進 spec，不改程式。

## Capabilities

### New Capabilities

- `test-tools-access`: 測試用的按鈕、頁面與 API 在哪些環境開放，以及關閉時的行為

### Modified Capabilities

- `gps-live-recording`: GPX 重播的開放條件由「開發與 demo 建置」改為「開放測試功能的環境」

## Impact

- Affected specs: test-tools-access（新增）、gps-live-recording（修改）
- Affected code:
  - New: src/lib/testTools.ts, src/lib/testTools.test.ts, src/app/router.testTools.test.tsx
  - Modified: src/app/router.tsx, src/app/home/HomePage.tsx, src/app/home/HomePage.test.tsx, src/features/record/components/LiveRecordPage.tsx, src/features/record/components/LiveRecordPage.test.tsx, src/features/record/geo/getLocationSource.ts, src/features/record/geo/getLocationSource.test.ts, .env.example, supabase/README.md
  - Removed: (none)
- 部署：合併前要先在 Vercel 替 beta 與 PR 預覽站設定 `VITE_ENABLE_TEST_TOOLS=true`，否則這些站的測試功能會消失
- 跨模組影響：運動紀錄（計時畫面的測試鈕、GPX 重播）→ 需處理 → 在這個 change 內改用同一個開關。會員、紀錄查閱、紀錄編修、通知、徽章：無
