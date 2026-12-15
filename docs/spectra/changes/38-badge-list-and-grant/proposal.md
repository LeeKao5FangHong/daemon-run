## 涵蓋的規格

- `docs/specs/06-badge/badge.md`：FR-BADGE-01..06；NFR-BADGE-01..03；AC-BADGE-01..07
- `docs/specs/shared/nfr-common.md`：NFR-COM-02、05、06、07、08、11
- `docs/specs/05-notification/notification.md`：獲得徽章通知（badge_earned）的觸發，內容由 #37 提供

## Why

使用者達成運動條件後要能獲得徽章並看到它（#38）。目前 `/badges` 只是暫時頁面，後端只有徽章列表端點，判斷徽章的函式是預留的呼叫點、永遠回傳空陣列，所以沒有任何徽章會被發放，也沒有地方查看。

## What Changes

這張 issue 分兩個階段，各自可以單獨驗收與合併。

**階段一：徽章列表與說明卡（前端，範例資料，不依賴 #31、#29）**

- `/badges` 徽章列表頁：依類型分類、已取得與未取得分開、依名稱搜尋、清單與圖鑑檢視切換（對照 Penpot「C 徽章系統」11、12、13、63、64）
- 點徽章開說明卡：介紹、取得條件、目前進度（如「98 / 100 公里」）；已取得的顯示獲得時間；未取得為鎖定樣式（Penpot 14）
- 圖示延遲載入（NFR-BADGE-03）；載入中、空狀態、錯誤狀態齊全
- 資料介面（`ActivityApi` 同樣的做法）：由範例資料實作，用暫定的徽章清單；暫定清單明確標示為暫定，等 MVP 徽章清單決定後替換

**階段二：取得規則、獲得動畫與通知（相依 #29、#31、#26、#37）**

- 後端把預留的徽章判斷換成真正的規則：次數累積、連續達成；每筆紀錄新增、編修、隱藏、取消隱藏、刪除、還原後重新判斷所有上架徽章；隱藏與已刪除的紀錄不計入；同一徽章不重複發放（資料庫唯一鍵）；發放與撤銷都寫入發放紀錄
- 說明卡的進度需要「目標值」，現有的徽章列表回應只有目前進度，要補上目標值與單位
- 結果畫面的獲得動畫：多個徽章依序顯示；系統開啟減少動態時改為淡入
- 取得時發 App 內通知（呼叫 #37 的共用函式）
- 前端由範例資料改接後端（HTTP 版資料介面）

## Non-Goals

- 期間限定徽章（FR-BADGE-07）：規格範圍為「後續」
- 徽章管理後台（FR-BADGE-08）：規格範圍為「後續」，暫用 Supabase 管理介面
- 已取得的徽章是否在編修或刪除後收回：規格列為待討論，本次維持「判斷時不收回」；撤銷的欄位與發放紀錄仍保留
- 漢堡選單統一規格（Penpot 65）：使用者說要與 #38 一起處理，是否納入本 change 由使用者決定，目前不納入（見 design 的 Open questions）
- 修改 `docs/specs`：change 內不改規格，需求有出入時回報

## Capabilities

### New Capabilities

- `badge-list`: 徽章列表、搜尋、分類與說明卡（階段一）
- `badge-evaluation`: 取得規則判斷、發放與撤銷紀錄、獲得動畫與通知（階段二）

### Modified Capabilities

- `api-endpoints`: 徽章列表回應新增目標值與單位，讓說明卡能顯示「目前 / 目標」（階段二）

## Impact

跨模組影響：

- 運動紀錄：結果畫面要播放獲得動畫，等 #31 的結果畫面；判斷的呼叫點在新增與匯入紀錄的後端流程
- 紀錄編修：編修、隱藏、取消隱藏、刪除、還原後重新判斷進度（AC-BADGE-05）
- 通知：取得時發通知，呼叫 #37 的共用函式
- 紀錄查閱、會員：無

影響的程式：

- 前端：徽章功能資料夾 `src/features/badge`、路由 `src/app/router.tsx` 的 `/badges`、`src/locales/zh-TW.ts`、徽章圖示 `src/assets/badges`
- 後端：`supabase/functions/_shared/compute.ts` 的徽章判斷、`supabase/functions/api/services/badges.ts`、`src/types/api/notifications.ts` 的徽章回應
- 資料：`supabase/seed.sql` 目前沒有徽章資料，MVP 徽章清單決定後要新增

相依與阻礙（2026-12-12 對照分支 `bf763e1` 更新）：

- 通知依賴 #37 已解除：PR #69 已合併，`supabase/functions/_shared/notify.ts` 的 `createNotification` 可直接使用
- 判斷規則只依紀錄欄位與 `badges.rule`，不需要等 #29 的計算邏輯才能寫；熱量類徽章的數值仍以 #29（PR #91，未合併）算出的熱量為準
- 獲得動畫接到結果畫面（3.1）仍等 #31
- MVP 徽章清單（名稱、門檻）仍未決定；只影響 seed 資料，不影響判斷函式
- 階段二後端另開分支 `feat/38-badge-evaluate`，接在 `feat/78-workout-timer`（PR #99，已含 PR #85 的內容，兩者都未合併）上；#99、#85 合併前，本分支對 `dev` 的差異會包含它們
