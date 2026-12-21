## 涵蓋的規格

規格來源為 PR #169（分支 `docs/167-weekly-goal-home`，使用者指示視同已通過）。

- `docs/specs/01-member/profile.md`：FR-PROF-06..08；AC-PROF-05..12
- `docs/specs/01-member/README.md`：User 的 `dailyGoalMinutes`、`weeklyGoalCount`，DailyGoalChange、WeeklyGoalChange
- `docs/specs/03-record-view/trends.md`：FR-TRD-04、06；AC-TRD-06、07、10、12
- `docs/specs/06-badge/badge.md`：連續達成（`active_weeks`）引用 FR-TRD-06
- `docs/specs/03-record-view/home.md`：FR-HOME-01..07；AC-HOME-01..08
- `docs/specs/shared/nfr-common.md`：NFR-COM-02、05、06、08、10、11

## Why

首頁（#68）的本週紀錄與每週目標仍是範例資料（`src/app/home/api.ts` 的 `loadSampleHome`），是前後端還沒串起來的最後一塊。首頁的本週運動進度需要每週目標，但 #113 已把每週目標從 API 拿掉；規格 #167 決定加回每週目標，讓它同時決定首頁本週進度與持續運動週數，並規定每日、每週目標除了第一次設定外，修改都從下一個週期生效。

## What Changes

- **目標與變更紀錄（後端）**
  - 每週目標預設改為 1；新增每日目標變更紀錄表；每日、每週目標的變更紀錄都依「第一次設定立即生效、之後的修改從下一個週期生效」寫入生效日。
  - `GET /me/profile` 回傳目前生效的 `dailyGoalMinutes`、`weeklyGoalCount`，以及待生效的新值與生效日；`PATCH /me/profile` 接受 `weeklyGoalCount`。
- **持續運動週數（後端）**
  - 趨勢的目前與最長持續週數改為「一週有紀錄的天數 ≥ 該週當時的每週目標」；連續達成徽章用同一規則。
- **設定頁（前端）**
  - 「設定目標」區塊加上每週目標，並顯示待生效的新值（「明天起改為 X 分鐘」「明天起取消」「下週起改為 X 天」）。
- **首頁（前端）**
  - 改用 `activityApi` 讀本週紀錄、用個人資料的生效目標；本週進度改為「有紀錄就算達成」，單位改為「天」；移除範例資料。

## Non-Goals

- 每日目標達成的額外獎勵：規格待討論。
- 本週目標提醒通知：規格為「後續」。
- 運動心情日曆畫面本身、首頁的版面調整。
- 前端其他頁面仍以台灣時間顯示日期（既有做法），本 change 只讓首頁的「今天／本週」依個人資料時區。

## Capabilities

### New Capabilities

- `home-page`: 首頁的招呼語、今日運動、本週運動進度、捷徑與載入錯誤狀態（FR-HOME-01..07）

### Modified Capabilities

- `user-profile`: 新增每日、每週目標的設定、生效規則與待生效顯示（FR-PROF-06..08）
- `api-endpoints`: 個人資料端點加回每週目標與待生效欄位；個人紀錄的持續週數改依當週每週目標與有紀錄的天數（FR-TRD-04、06）

## Impact

跨模組影響：

- 會員：個人資料 API、設定頁的設定目標區塊
- 紀錄查閱：趨勢頁持續運動週數、首頁
- 徽章：連續達成徽章的進度與發放；改每週目標後重算進度
- 運動紀錄、紀錄編修、通知：無（沿用既有的重算時機）

影響的程式：

- 資料庫：supabase/migrations 新增遷移檔（每週目標預設、每日目標變更紀錄、生效日觸發器、internal.personal_records）
- 後端：supabase/functions/api/services/account.ts、supabase/functions/_shared/badges.ts、supabase/functions/api/services/badges.ts
- 共用型別：src/types/api/account.ts
- 前端：src/features/user/components/profile/GoalSettings.tsx、src/app/home/、src/features/history/api.http.ts 與 types.ts（列表摘要補上移動時間與當地日期）、src/locales/zh-TW.ts
- 測試：supabase/tests/trends.test.ts、supabase/tests/profileAndNotifications.test.ts、首頁與設定頁的元件測試

## Open questions

1. 每週目標的設定畫面沒有設計稿（Penpot `70_Daily_Goal` 只有每日目標），暫定在同一個調整視窗加 1–7 天的選擇，需設計確認。
2. 既有帳號的 `weekly_goal_count` 是舊預設 3（#113 之後已無法修改），本 change 一律改為 1 並清掉舊變更紀錄，請確認雲端 dev 專案沒有需要保留的值。
