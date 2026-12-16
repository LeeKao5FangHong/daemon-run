## 涵蓋的規格

- `docs/specs/01-member/profile.md`：FR-PROF-06（目前只寫「每週目標次數」，沒有每日目標）、AC-PROF-05
- `docs/specs/01-member/README.md`：User 資料（尚無每日目標欄位）
- 設計稿：Penpot「H 通知系統、選單」頁 `70_Daily_Goal`（390 × 844）
- Issue：#124（階段一：只有每日運動分鐘數）、PR #126

**規格缺口（暫定，需另開 docs PR 補）**：`docs/specs/` 沒有「每日運動目標」的 FR / AC，規格的設定頁也只寫四個可展開區塊。本 change 的行為依 issue #124 與使用者在實作時逐項指定的內容整理，一律標「暫定」；規格定案後再對齊。

## Why

首頁的「今日運動目標」原本固定用範例資料的 30 分鐘，使用者沒有地方設定自己的目標。設定裡要有每日運動目標，且調整畫面要照 Penpot 70 畫面的樣子（從下方升起的面板），首頁的今日目標也要跟著設定、並能點進去修改。

## What Changes

- 設定視窗與設定頁新增可展開的「設定目標」區塊：欄位平時鎖住，顯示目前目標（沒設定顯示「未設定」），右邊有筆圖示（暫定）。
- 按筆開啟從下方升起的調整面板（`70_Daily_Goal`）：大數字、減少與增加圓鈕（每次 ±5 分鐘，5–180 分鐘）、15／30／45／60 分快選、「取消目標」、「儲存目標」。設計稿沒有「取消目標」，保留成文字連結。
- 首頁今日運動目標卡片可點：電腦版開設定視窗、較窄時進設定頁，並展開「設定目標」。
- 首頁今日運動目標跟著設定的分鐘數：達成後百分比最多 100%，左邊改顯示「已達成」，右邊目標不變。
- 沒設定每日目標時，卡片標題改「今日運動時數」，只顯示靠右放大的今日時數，沒有目標、百分比與進度條；兩種狀態的卡片同高。
- 設定視窗點外面的空白處可以關閉。
- 共用型別新增 `dailyGoalMinutes`（回應端先當選填，後端欄位 #113 完成前不會壞）。

## Non-Goals

- 每週、熱量、距離、時間範圍、滑桿等目標型態：issue #124 階段二，另開 change。
- 資料表欄位與完整後端：由 #113 負責；本 change 只加一行欄位對應。
- 不修改 `docs/specs/`：規格同步另開 docs PR。

## Capabilities

### New Capabilities

- `daily-goal`：每日運動目標的設定（調整面板、儲存、取消）與首頁今日目標／今日運動時數的顯示（暫定，規格尚未收錄）

### Modified Capabilities

（無）

## Impact

- 前端：`src/features/user/components/profile/`（`GoalSettings`、`DailyGoalInput`、`SettingsSections`、`SettingsDialog`、`ProfilePage`）、`src/app/home/HomePage.tsx`、`src/app/AppLayout.tsx`、`src/locales/zh-TW.ts`、`src/types/api/account.ts`。
- 後端：Edge Function 的會員資料欄位對應一行。
- 跨模組影響：會員（設定）、首頁；其他模組無。

## Open questions

- 每日目標的 FR / AC 編號與驗收條件尚未在 `docs/specs/` 定義。
- 設計稿 70 沒有「取消目標」，規格也未說明能否取消。
- 首頁「已達成」「今日運動時數」兩種顯示設計稿沒有，為暫定。
