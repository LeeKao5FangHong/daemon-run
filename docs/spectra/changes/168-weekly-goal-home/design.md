## Context

- **首頁**：`src/app/home/HomePage.tsx` 的暱稱與每日目標已改用 `useProfile`；本週紀錄與每週目標仍來自 `src/app/home/api.ts` 的 `loadSampleHome`。`progress.ts` 的 `getWeekProgress` 以「達成每日目標」判斷達成日，心情型別是 `happy／ok／sad`，日期固定以台灣時間換算。
- **每週目標的資料庫物件還在**：`profiles.weekly_goal_count`（預設 3，1–7）、`weekly_goal_changes`（`unique (user_id, effective_week_start)`）與 `internal.record_weekly_goal_change` 觸發器（新增 profiles 時與修改時都寫一筆、生效週為當週週一）。#113 只把它從 API 拿掉（`supabase/functions/api/services/account.ts` 的 `updateProfile` 註解）。
- **每日目標**：`profiles.daily_goal_minutes`（#113），沒有變更紀錄，修改立即生效。
- **持續週數有兩套算法且彼此不一致**：
  - 趨勢：`internal.personal_records`（`20261203110000_create_trend_functions.sql`）用 profiles 目前的 `weekly_goal_count` 判斷每一週，且以紀錄筆數 `count(*)` 計算，不是天數。
  - 徽章：`supabase/functions/_shared/badges.ts` 的 `weekStreaks` 以「該週有紀錄」判斷；`supabase/functions/api/services/badges.ts` 的 `isStreakBroken` 以最後一筆紀錄的日期判斷是否中斷。
- **列表摘要**：`activityApi.getActivities` 回傳的前端型別 `ActivitySummary` 沒有移動時間與當地日期，API 回應（`activitySummarySchema`）有 `movingSec`、`localDate`。

## Goals / Non-Goals

**Goals:**

- 每日、每週目標依規格的生效規則寫入變更紀錄，API 回傳目前生效的值與待生效的新值（FR-PROF-06..08，AC-PROF-05..12）
- 趨勢與連續達成徽章用同一規則：一週有紀錄的天數 ≥ 該週當時的每週目標（FR-TRD-04、06，AC-TRD-06、07、10、12）
- 設定頁可設定每週目標並顯示待生效的值
- 首頁改接後端（FR-HOME-01..07，AC-HOME-01..08）

**Non-Goals:**

- 每日目標的額外獎勵、本週目標提醒通知（規格待討論或後續）
- 首頁以外的前端頁面改用個人資料時區（現況以台灣時間顯示）
- 運動心情日曆、首頁版面調整

**In scope／Out of scope**：In scope 為上列 Goals 涉及的資料庫、`/me/profile`、趨勢個人紀錄、徽章週數、設定頁目標區塊、首頁；其他端點與頁面 Out of scope。

## Decisions

### profiles 的目標欄位存「最後一次設定的值」，生效值由變更紀錄算出

`profiles.daily_goal_minutes`、`weekly_goal_count` 改為「使用者最後一次儲存的值」，可能還沒生效。某一天的每日目標取 `daily_goal_changes` 中 `effective_from` 不晚於那天的最新一筆（沒有任何一筆為未設定）；某一週的每週目標取 `weekly_goal_changes` 中 `effective_week_start` 不晚於那週週一的最新一筆（沒有任何一筆為 1）。`effective_*` 在未來的那一筆就是待生效的值。

理由：午夜或週一不必跑排程改 profiles；判斷過去的週本來就需要歷史。替代方案「profiles 存生效值、另存待生效欄位、排程到期搬移」需要排程且與歷史重複，不採用。

### 生效日由 profiles 觸發器決定

改寫 `internal.record_weekly_goal_change`，新增 `internal.record_daily_goal_change`，都在 profiles 的 `after update` 觸發，與 profiles 在同一交易：

- 該使用者沒有任何變更紀錄 → 這個週期（每日：使用者時區的今天；每週：本週一）。
- 已有變更紀錄 → 下一個週期（明天；下週一）。
- `on conflict (user_id, 生效日) do update`：生效前再改以最後一次為準。
- profiles 新增時不再寫變更紀錄（預設值不算使用者設定），移除 `profiles_record_weekly_goal_on_insert`。

### 既有資料：每週目標一律改為 1、清掉舊變更紀錄

`weekly_goal_count` 預設改 1，既有列全部更新為 1，刪除 `weekly_goal_changes` 全部列（#113 之後使用者無法修改，舊值是預設 3 或測試資料）。更新時要先停用每週目標觸發器或在刪除前更新，避免更新本身寫入新的變更紀錄。既有 `daily_goal_minutes` 不為 null 的帳號補一筆 `daily_goal_changes`，生效日為遷移當天（使用者時區）。

### 持續週數：SQL 與 TypeScript 各一份，依同一組 AC 測試

- 趨勢：改寫 `internal.personal_records` 的 `met_weeks`：以 `count(distinct local_date)` 計天數，與該週的目標（`weekly_goal_changes` 查詢，預設 1）比較。
- 徽章：`weekStreaks` 改為「每週有紀錄的天數 ≥ `goalOf(週一)`」，`judgeAndSave` 讀取該使用者的 `weekly_goal_changes` 後傳入。
- 徽章列表的「是否已中斷」改呼叫 `get_personal_records`（目前持續週數為 0 即中斷），取代 `isStreakBroken` 的「最後一筆紀錄日期」判斷。

理由：徽章判斷是純函式（有 `activityType`、期間限定等過濾），不適合改成呼叫 SQL；兩份實作用相同情境的測試（AC-TRD-06、07、10、12）鎖住。

### 改每週目標後重算徽章進度

`PATCH /me/profile` 有 `weeklyGoalCount` 時，更新成功後呼叫 `evaluateBadges(admin, userId, null)`。`evaluateBadges` 的 `activityId` 改為可為 null（發放紀錄的 `activity_id` 本來就允許 null）。重算失敗不讓 PATCH 失敗，只記錄錯誤（與紀錄流程呼叫徽章判斷的做法相同）。

### 首頁讀本週紀錄：以 localDate 分組、日期依個人資料時區

- `HomePage` 改用 `useHomeActivities`（新 Hook，`src/app/home/`）：以 `activityApi.getActivities` 讀取，條件為開始日 = 本週一前一天（台灣時間換算的 `fromDay`，涵蓋時區差），讀完所有 `nextCursor`；回來後只保留 `localDate` 在本週一到週日（個人資料時區）的紀錄。
- `ActivitySummary` 補上 `movingSec`、`localDate`（`api.http.ts` 從回應對應，範例實作也補上）。
- 「今天」與「本週一」以 `Intl.DateTimeFormat` 依 `profile.timezone` 計算；個人資料還沒載到時先顯示載入中。
- 心情改用共用的 `Mood`（`happy／neutral／sad`），`neutral` 用原本「普通」的圖示。
- 達成日改為「有紀錄就算」；格數為 `max(每週目標, 達成天數)`；文字單位改為「天」。

### 設定頁：每週目標放在同一個調整視窗

`GoalSettings` 顯示兩個唯讀欄位（每日目標、每週目標）；有待生效的值時，欄位下方顯示「明天起改為 X 分鐘」「明天起取消」「下週起改為 X 天」。調整視窗加上 `WeeklyGoalInput`（1–7 天的分段單選，沿用 `SegmentedControl`），初始值為最後一次儲存的值（有待生效的用待生效的值）；儲存時只送有改動的欄位。沒有設計稿，見 Open questions。

## Implementation Contract

**行為**

- 新帳號：每日目標未設定、每週目標 1；第一次設定每日目標當天生效、第一次修改每週目標當週生效；之後的修改分別從明天、下週一生效。
- 設定頁顯示目前生效的值與待生效的新值；首頁、趨勢、徽章只看生效的值。
- 持續週數：一週（週一至週日，`local_date`）有紀錄的天數 ≥ 該週目標才計一週；本週未達成不中斷。

**介面**

- `profileSchema`（`src/types/api/account.ts`）：
  - `dailyGoalMinutes: number | null`（今天生效的值）
  - `weeklyGoalCount: number`（本週生效的值，1–7）
  - `pendingDailyGoal: { minutes: number | null; effectiveFrom: string } | null`
  - `pendingWeeklyGoal: { count: number; effectiveFrom: string } | null`（`effectiveFrom` 為 YYYY-MM-DD）
- `updateProfileRequestSchema`：加回 `weeklyGoalCount`（整數 1–7）。
- 資料表 `daily_goal_changes(id, user_id, daily_goal_minutes smallint null, effective_from date, created_at, unique (user_id, effective_from))`，RLS 只能讀自己的。
- `evaluateBadges(admin, userId, activityId: string | null)`。
- `weekStreaks(activities, today, goalOf: (weekStart: string) => number)`。

**失敗模式**

- `weeklyGoalCount` 超出 1–7 或不是整數：`invalid_request`，profiles 與變更紀錄都不變。
- 首頁讀紀錄失敗：顯示一般錯誤與重試（FR-HOME-07、AC-HOME-08），不顯示錯誤碼。
- 改目標後重算徽章失敗：PATCH 仍成功。

**驗收**

- 資料庫測試：AC-PROF-05、06、08..12 的生效日與 API 回應；AC-TRD-06、07、10、12。
- 單元測試：`weekStreaks` 對應 AC-TRD-06、07、10、12；`account.ts` 的生效值與待生效值計算。
- 元件測試：設定頁 AC-PROF-05..12 的顯示；首頁 AC-HOME-01..08。
- `npm run lint`、`typecheck`、`build`、`test`、`npm run test:db` 通過。

## Risks / Trade-offs

- 兩份持續週數實作可能分歧 → 以相同 AC 的測試鎖住，並在兩邊註解互相指向。
- 清掉既有每週目標資料不可逆 → 只影響 #113 之後已無法修改的值；遷移前在 Open questions 請使用者確認。
- 首頁多讀一天前的紀錄再過濾，筆數略增（估計每週數筆到數十筆，未量測），以讀完所有分頁保證正確。
- `HomePage.tsx` 與 PR #164（移除 `BadgeTestGrant`）會衝突；後合併的一方解衝突。

## Open questions

1. 每週目標的設定畫面沒有設計稿，暫定在同一個調整視窗用 1–7 天的分段單選，需設計確認。
2. 雲端 dev 專案既有帳號的每週目標會被改為 1、舊變更紀錄會被刪除，需使用者確認沒有要保留的資料。
