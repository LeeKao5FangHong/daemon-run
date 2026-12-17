**涵蓋的規格**

- `docs/specs/01-member/profile.md`：FR-PROF-06；AC-PROF-05、AC-PROF-06
- `docs/specs/01-member/README.md`：User 的 `dailyGoalMinutes`（整數或 null，5–180、5 的倍數，預設 null）
- `docs/specs/shared/glossary.md`：每日目標 `dailyGoalMinutes`
- 對應 issue：#113

## Why

#98 把偏好設定的目標從「每週 1–7 次」改為「選填的每日運動分鐘數」，但後端 `profiles` 與 `/me/profile` 還只有 `weekly_goal_count`，前端（#30、#124／PR #126）存不進每日目標，儲存會失敗。

## What Changes

- `profiles` 新增 `daily_goal_minutes`：smallint、可為 null、預設 null，檢查條件為 5–180 且為 5 的倍數；前端角色（authenticated）可以更新這個欄位，RLS 仍限制在本人那一列。
- `GET /me/profile` 與 `PATCH /me/profile` 的回應新增 `dailyGoalMinutes: number | null`，**不再回傳 `weeklyGoalCount`**（issue #113 的約定；前端目前沒有畫面讀這個欄位）。
- `PATCH /me/profile` 接受 `dailyGoalMinutes`：5–180 的 5 倍數，或 null 取消目標；0、32、185 等不符合的值回傳 `invalid_request`，資料不變。
- `PATCH /me/profile` **不再接受 `weeklyGoalCount`**：請求 schema 是 strict，送出這個欄位回傳 `invalid_request`。使用者無法再透過 API 改每週目標；保留的 `weekly_goal_count` 欄位、`weekly_goal_changes` 與觸發器不刪，趨勢的連續運動週數（FR-TRD-06）沿用目前的值。
- 共用的 `src/types/api/account.ts` 新增 `dailyGoalMinutesSchema`，`profileSchema` 改為 `dailyGoalMinutes`、移除 `weeklyGoalCount`；`updateProfileRequestSchema` 也移除 `weeklyGoalCount`。

## Non-Goals

- 刪除 `weekly_goal_count`、`weekly_goal_changes` 與相關觸發器：趨勢與徽章可能還在用，issue 列為另外討論。
- 趨勢的持續運動週數改算法（#105，趨勢負責人處理）。
- 達成每日目標的額外獎勵：規格寫「獎勵內容待討論」，屬徽章模組。
- 前端畫面：#30／#124 已完成。

## Capabilities

### New Capabilities

（無）

### Modified Capabilities

- `api-endpoints`：個人資料端點改為讀寫選填的每日運動目標 `dailyGoalMinutes`，回應不再含每週目標。
- `data-schema`：`profiles` 新增 `daily_goal_minutes` 欄位與範圍檢查、預設 null。

## Impact

- 跨模組影響：
  - 會員：本 change。
  - 紀錄查閱：趨勢的持續運動週數仍讀保留的 `weekly_goal_count`，不受影響（#105 另外調整）。
  - 徽章：「連續 4 週達成每週目標」徽章仍讀保留欄位；是否改用每日目標由徽章負責人決定。
  - 通知：`weekly_goal` 通知類型為後續項目，不需處理。
  - 運動紀錄、紀錄編修：無。
- 程式：supabase/migrations/（新 migration）、supabase/functions/api/services/account.ts、src/types/api/account.ts、前端測試用的 Profile fixture、supabase/tests/profileAndNotifications.test.ts。
- API：`/api/v1/me/profile` 回應移除 `weeklyGoalCount`，PATCH 不再接受 `weeklyGoalCount`。

## Open Questions

1. ~~專案慣例寫「/api/v1 只做向下相容的變更」，但 issue #113 要求 `GET /me/profile` 不再回傳 `weeklyGoalCount`。~~ 使用者決定（2026-12-16）：照 issue 移除，標為破壞性變更。
2. ~~issue 沒有說 `PATCH /me/profile` 是否還接受 `weeklyGoalCount`。~~ 使用者決定（2026-12-16）：PATCH 也不再接受，見 design.md「PATCH 也移除 weeklyGoalCount」。
