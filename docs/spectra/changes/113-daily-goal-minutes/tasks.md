## 1. 資料庫

- [x] 1.1 依「每日目標用 nullable smallint 加 check 限制」新增 migration：`profiles.daily_goal_minutes`（smallint、可為 null、預設 null、check 5–180 且為 5 的倍數），並 `grant update (daily_goal_minutes)` 給 authenticated，滿足「Profiles store an optional daily goal in minutes」（FR-PROF-06、NFR-COM-02）。驗證：`supabase/tests/profileAndNotifications.test.ts` 的「AC-PROF-06 a new profile starts without a daily goal」「AC-PROF-06 the database rejects a daily goal outside 5–180 or not a multiple of 5」，以及本人以前端金鑰可更新、更新別人的列影響 0 列的測試，在 `npm run test:db -- --mode verify` 通過。

## 2. 共用 schema 與個人資料端點

- [x] 2.1 依「回應移除 weeklyGoalCount，請求保留」與「與前端 PR #126 的共用型別」，`src/types/api/account.ts` 新增 `dailyGoalMinutesSchema`（整數、5–180、5 的倍數）；`profileSchema` 加必填 nullable 的 `dailyGoalMinutes`、移除 `weeklyGoalCount`；`updateProfileRequestSchema` 加 nullable 的 `dailyGoalMinutes`、保留 `weeklyGoalCount`。前端測試的 Profile fixture 跟著改成 `dailyGoalMinutes`。驗證：`src/types/api/account.test.ts` 的 schema 測試（0、32、185、5.5 失敗；5、180、null 通過）與既有前端測試在 `npm test` 通過，`npm run typecheck` 通過。
- [x] 2.2 Profile endpoints read and update the signed-in user's profile：`services/account.ts` 讀寫 `daily_goal_minutes`，回應不含 `weeklyGoalCount`。驗證：`profileAndNotifications.test.ts` 的「AC-PROF-05 changing the daily goal from 30 to 45 minutes is kept」「AC-PROF-06 a new user has no daily goal until one is set」「AC-PROF-06 an out-of-range daily goal is rejected and null clears it」通過；既有每週目標變更紀錄測試改名為不帶 AC 編號、改從資料庫確認目標後仍通過。[after: 1.1, 2.1]

## 3. 收尾

- [ ] 3.1 依 `supabase/README.md` 先 dry-run 再推 migration 到驗證用專案，`npm run test:db -- --mode verify` 全部通過；`npm run lint`、`npm run format:check`、`npm run typecheck`、`npm test` 通過。NFR-COM-02 以 1.1 的更新權限測試確認；本 change 沒有畫面，NFR-COM-06、08、10 不適用。[after: 2.2]
