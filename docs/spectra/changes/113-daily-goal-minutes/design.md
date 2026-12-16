## Context

`profiles` 目前只有 `weekly_goal_count`（smallint、預設 3、1–7），`/me/profile` 讀寫 `weeklyGoalCount`；改每週目標時觸發器會寫一筆 `weekly_goal_changes`，趨勢與徽章讀這兩處。#98 已把規格改為選填的每日運動分鐘數（FR-PROF-06），前端 PR #126 已在 `src/types/api/account.ts` 加上 `dailyGoalMinutes`，並在 `services/account.ts` 加了欄位對應，但資料表還沒有欄位。

`authenticated` 角色對 `profiles` 只有逐欄的 update 權限（`add_rls_policies.sql`、`update_profiles_for_member_v2.sql`），新欄位要另外授權。

## Goals / Non-Goals

**Goals:**

- `profiles.daily_goal_minutes` 欄位、檢查條件、預設 null、本人可更新。
- `/me/profile` 回應 `dailyGoalMinutes`、不回應 `weeklyGoalCount`；PATCH 接受 5–180 的 5 倍數或 null。
- 資料庫測試涵蓋範圍檢查與預設值；API 測試涵蓋 AC-PROF-05、AC-PROF-06 與 0／32／185／null。

**Non-Goals:**

- 刪除 `weekly_goal_count` 欄位、`weekly_goal_changes` 與觸發器（另外討論）。
- 趨勢持續運動週數改算法（#105）、每日目標獎勵（徽章，獎勵內容待討論）、前端畫面（#30／#124）。

## Decisions

### 每日目標用 nullable smallint 加 check 限制

`daily_goal_minutes smallint null default null check (daily_goal_minutes between 5 and 180 and daily_goal_minutes % 5 = 0)`。null 時 check 結果為 null，視為通過，所以「未設定」不需要另外寫條件。範圍與倍數同時寫在 Zod（`dailyGoalMinutesSchema`）與資料庫：Zod 先擋下並回 `invalid_request`，資料庫是最後一道防線；`updateProfile` 已把 23514 轉成 `invalid_request`。

### 回應移除 weeklyGoalCount，請求保留

照 issue #113，`profileSchema` 移除 `weeklyGoalCount`、加上必填的 `dailyGoalMinutes: number | null`（後端一律回傳）。`updateProfileRequestSchema` 保留 `weeklyGoalCount`（1–7），讓每週目標變更紀錄的測試與趨勢在保留期間照常運作；這是向下相容的做法，等刪除每週目標的討論時一起移除。

### PATCH 也移除 weeklyGoalCount

**Supersedes**: 113-daily-goal-minutes / 回應移除 weeklyGoalCount，請求保留

使用者決定（2026-12-16）：`updateProfileRequestSchema` 與 `services/account.ts` 的 `PROFILE_FIELD_COLUMNS` 都移除 `weeklyGoalCount`。

- 送出 `weeklyGoalCount` 時回 400 `invalid_request`，不是忽略：`updateProfileRequestSchema` 用 `.strict()`，多餘欄位一律拒絕，與已移除的 `birthYear` 相同（既有測試「returns and updates gender and height without avatar or birth year」）。
- 後果：使用者無法再透過 API 改每週目標。`weekly_goal_count` 欄位、`weekly_goal_changes` 與觸發器照 proposal 不刪；每個人的每週目標停在目前的值（新使用者為預設 3），趨勢的連續運動週數（FR-TRD-06）與「連續 4 週達成每週目標」徽章沿用這個值，直到 #105 與徽章負責人調整。觸發器仍會在欄位被直接改動時（例如資料庫維護）記錄變更。
- 呼叫端檢查（`git grep weeklyGoalCount`，dev 與 PR #126 的 `feat/124-daily-goal-section`、`feat/30-daily-goal-and-routes`）：前端沒有任何畫面或 API 呼叫送出 `weeklyGoalCount`。`src/features/user/schemas.ts` 的 `preferencesFormSchema` 還有 `weeklyGoalCount`，但沒有元件使用，只有 `schemas.test.ts` 測它，不會壞；清理屬前端，不在本 change。會壞的只有 `supabase/tests/profileAndNotifications.test.ts` 裡透過 PATCH 改每週目標的兩個測試，改為直接以 service role 更新欄位來驗證觸發器。PR #126 的測試 fixture 仍帶 `weeklyGoalCount`，與本 change 合併時要跟著改（衝突處理由使用者確認後再做）。

### 與前端 PR #126 的共用型別

PR #126 把回應的 `dailyGoalMinutes` 先寫成 `.optional()`、保留 `weeklyGoalCount`。本 change 以後端實際回傳為準，改為必填 nullable 並移除 `weeklyGoalCount`；兩個 PR 都改 `src/types/api/account.ts` 與 `services/account.ts` 的欄位對應，後合併的一方解衝突，以本 change 的型別為準（欄位名稱與規則相同，只差 optional）。

## Implementation Contract

**行為**

- `GET /api/v1/me/profile`：回應含 `dailyGoalMinutes`（新使用者為 null），不含 `weeklyGoalCount`。
- `PATCH /api/v1/me/profile`：body `{ "dailyGoalMinutes": 45 }` 儲存並回傳 45；`{ "dailyGoalMinutes": null }` 清除並回傳 null；0、32、185、非整數回傳 400 `invalid_request`，資料不變。

**資料形狀**

- `src/types/api/account.ts`：`dailyGoalMinutesSchema = z.number().int().min(5).max(180).multipleOf(5)`；`profileSchema.dailyGoalMinutes: dailyGoalMinutesSchema.nullable()`；`updateProfileRequestSchema.dailyGoalMinutes: dailyGoalMinutesSchema.nullable()`（partial、strict），不含 `weeklyGoalCount`。
- `supabase/functions/api/services/account.ts`：`PROFILE_COLUMNS` 加 `daily_goal_minutes`、移除 `weekly_goal_count`；`ProfileRow`、`toProfile` 對應；`PROFILE_FIELD_COLUMNS.dailyGoalMinutes = 'daily_goal_minutes'`，移除 `weeklyGoalCount`。
- 新 migration：加欄位、check、`grant update (daily_goal_minutes) on public.profiles to authenticated`。

**失敗模式**

- 驗證失敗一律 400 `invalid_request`（Zod 或 23514），包含送出 `weeklyGoalCount`。

**驗收**

- `supabase/tests/profileAndNotifications.test.ts`：`AC-PROF-05`、`AC-PROF-06` 的 API 測試，0／32／185 被拒且資料不變、null 清除。
- 資料庫測試：直接寫入 0／32／185 得到 23514，未指定時為 null，5 與 180 可寫入；本人以 authenticated 可更新、無法更新別人的列。
- `npm run test:db -- --mode verify` 通過；`npm run lint`、`npm run format:check`、`npm run typecheck`、`npm test` 通過。

**範圍**

- In：migration、共用型別、`services/account.ts`、受型別影響的前端測試 fixture、資料庫與 API 測試。
- Out：前端畫面與 `preferencesFormSchema` 的清理、每週目標欄位與觸發器的刪除、趨勢與徽章規則。

## Risks / Trade-offs

- [移除回應的 weeklyGoalCount 不向下相容] → 前端與 E2E 目前沒有讀這個欄位（已搜尋 `src`），在 PR 說明；若團隊要維持 v1 相容，加回回應欄位即可。
- [每週目標無法再修改] → 趨勢與徽章沿用目前的值；由 #105 與徽章負責人決定改用什麼。
- [與 PR #126 衝突] → 後合併的一方解衝突，PR 說明中註明。
