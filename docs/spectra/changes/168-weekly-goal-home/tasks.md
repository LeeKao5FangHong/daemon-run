## 1. 資料庫：目標變更紀錄與持續週數

- [x] 1.1 目標生效規則（設計：生效日由 profiles 觸發器決定；既有資料：每週目標一律改為 1）：新增遷移檔，`weekly_goal_count` 預設改 1、既有列改為 1、刪除 `weekly_goal_changes` 既有列；移除新增 profiles 時寫變更紀錄的觸發器；改寫每週目標觸發器（沒有紀錄→本週一，已有→下週一，同生效週覆寫）；新增 `daily_goal_changes`（RLS 只讀自己的）與每日目標觸發器（沒有紀錄→今天，已有→明天，null 表示取消），並為已設定每日目標的帳號補一筆今天生效的紀錄。驗證：`supabase/tests/profileAndNotifications.test.ts` 以直接更新 profiles 的方式確認 AC-PROF-05、06、08、09、10、11、12 的生效日（含 spec 範例 2026-12-18 的情境，以實際的今天換算），`npm run test:db` 通過
- [x] 1.2 持續週數依當週目標與天數（需求：Trend endpoints return period totals, weekly kcal and personal records，`api-endpoints` MODIFIED）：改寫 `internal.personal_records`，一週有紀錄的不同 `local_date` 天數 ≥ 該週生效的每週目標（沒有變更紀錄為 1）才計一週，本週未達成不中斷。驗證：`supabase/tests/trends.test.ts` 有以 `AC-TRD-06`、`AC-TRD-07`、`AC-TRD-10`、`AC-TRD-12` 開頭的測試，並測「同一天 3 筆只算 1 天」 [after: 1.1]

## 2. 後端：個人資料 API 與徽章

- [x] 2.1 個人資料回傳生效值與待生效值（需求：Profile endpoints read and update the signed-in user's profile；設計：profiles 的目標欄位存「最後一次設定的值」，生效值由變更紀錄算出）：`profileSchema` 加上 `weeklyGoalCount`、`pendingDailyGoal`、`pendingWeeklyGoal`，`updateProfileRequestSchema` 加回 `weeklyGoalCount`（整數 1–7）；`account.ts` 依變更紀錄與使用者時區的今天、本週一算出生效值與待生效值。驗證：計算函式的單元測試涵蓋「沒有紀錄」「今天生效」「明天待生效」「待生效為取消」；`profileAndNotifications.test.ts` 以 `PATCH /me/profile` 測 AC-PROF-05..12 的回應與 0、8、2.5 被拒（取代「weeklyGoalCount 不再接受」的舊測試） [after: 1.1]
- [x] 2.2 連續達成徽章用同一規則（設計：持續週數 SQL 與 TypeScript 各一份；改每週目標後重算徽章進度）：`weekStreaks` 依每週有紀錄的天數與 `goalOf(週一)` 判斷，`judgeAndSave` 讀取該使用者的每週目標變更紀錄；`evaluateBadges` 的 `activityId` 可為 null；`PATCH /me/profile` 改了每週目標後重算徽章、失敗不影響回應；徽章列表的「已中斷」改看 `get_personal_records` 的目前持續週數。驗證：`_shared/badges.test.ts` 以 AC-TRD-06、07、10、12 的情境測 `weekStreaks`；`services/badges.test.ts` 測中斷時未取得的連續徽章進度為 0 [after: 1.2, 2.1]

## 3. 前端：設定頁與首頁

- [x] 3.1 設定頁的每週目標與待生效顯示（需求：Weekly goal can be set in the goal section (FR-PROF-07)、Goal changes after the first take effect in the next period (FR-PROF-06, FR-PROF-08)；設計：設定頁每週目標放在同一個調整視窗）：`GoalSettings` 顯示每日、每週兩個唯讀欄位與待生效文字（「明天起改為 X 分鐘」「明天起取消」「下週起改為 X 天」），調整視窗加 `WeeklyGoalInput`（1–7 天，沿用 `SegmentedControl`），初始值用待生效的值、只送有改動的欄位；文字放 `zhTW`。驗證：`GoalSettings.test.tsx` 有以 `AC-PROF-05`..`AC-PROF-12` 開頭的測試；儲存失敗顯示一般用語、值保留（NFR-COM-08）；欄位與按鈕可用鍵盤操作且有名稱（NFR-COM-06） [after: 2.1]
- [x] 3.2 列表摘要帶移動時間與當地日期：`ActivitySummary` 加上 `movingSec`、`localDate`，`api.http.ts` 從回應對應，範例實作補上相同欄位。驗證：`history` 的 `api.http.test.ts` 確認兩個欄位的對應；`npm run typecheck` 通過
- [x] 3.3 首頁改接後端（需求：Home greets the user and shows today's exercise against the daily goal (FR-HOME-01..04)、Home shows this week's progress against the weekly goal (FR-HOME-05)、Home offers start and shortcuts and handles loading errors (FR-HOME-06, FR-HOME-07)；設計：首頁讀本週紀錄）：新增 `useHomeActivities` 讀取本週紀錄（從本週一前一天起、讀完所有分頁、依 `localDate` 過濾到個人資料時區的本週）；今日運動只用分鐘；本週進度改為有紀錄就算、格數為 `max(每週目標, 達成天數)`、單位「天」；心情改用 `happy／neutral／sad`；移除 `loadSampleHome` 與 `HomeData` 的範例欄位。驗證：`HomePage.test.tsx` 與 `progress.test.ts` 有以 `AC-HOME-01`..`AC-HOME-08` 開頭的測試；「今天／本週」以非台灣時區（例如 America/Los_Angeles）測一次（NFR-COM-10）；載入失敗與重試（NFR-COM-08） [after: 3.2, 2.1]

## 4. 驗收

- [x] 4.1 全部檢查：`npm run lint`、`npm run format:check`（改到的檔案）、`npm run typecheck`、`npm run build`、`npm run test` 與 `npm run test:db` 通過；AC-PROF-05..12、AC-TRD-06、07、10、12、AC-HOME-01..08 各有至少一個測試。驗證：貼出各指令結果 [after: 1.2, 2.2, 3.1, 3.3]
