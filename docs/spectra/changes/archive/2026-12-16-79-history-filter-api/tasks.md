## 1. 資料庫函式

- [x] 1.1 新增 migration：列表查詢改用資料庫函式 list_activities（關鍵字比對規則、類型、心情、標籤、距離、日期範圍以 local_date 比對、六種排序、排序游標帶排序值與開始時間字串的 keyset 條件、`p_deleted` 時只取刪除未滿 30 天），以 security invoker 執行並限定 `auth.uid()`，滿足「List and batch database functions keep access limited to the owner」。驗證：`npx supabase db push --remote --yes` 成功，`supabase/tests/historyFilters.test.ts` 的「list_activities returns only the caller's records」通過。
- [x] 1.2 同一個 migration 新增 save_activity_batch：在單一交易中依序呼叫 save_activity_results，只給 service role。驗證：`supabase/tests/batchActivities.test.ts` 的「save_activity_batch is not executable with frontend credentials and rolls back on failure」與 AC-EDIT-16 測試通過。[after: 1.1]

## 2. 共用 schema

- [x] 2.1 `src/types/api/activities.ts`：列表查詢 schema 加入 keyword、types、moods、minDistanceM、maxDistanceM、fromDate、toDate、sort（逗號分隔字串轉陣列、非法值回 invalid_request）；新增最長距離端點、批次刪除與還原的請求與回應 schema；`/deleted` 回應加 nextCursor。驗證：`src/types/api/activities.test.ts` 新增的 schema 測試在 `npm test` 通過。

## 3. 列表與最近刪除端點

- [x] 3.1 Activity list endpoints search, filter and sort with stable cursor pages：`listActivities` 改呼叫 list_activities RPC，游標編碼 `{ sort, v, at, id }`，與 sort 不符回 invalid_request；`GET /activities` 接上新參數（`type` 與 `types` 合併）。驗證：`supabase/tests/historyFilters.test.ts` 的 AC-HIST-09、10、11、12、13、15、16 測試與既有 `readActivities.test.ts` 通過。[after: 1.1, 2.1]
- [x] 3.2 The recently deleted endpoint supports the list conditions and remaining days：`GET /activities/deleted` 用相同條件、排序與分頁，每筆帶 deletedAt 與 remainingDays。驗證：`historyFilters.test.ts` 的 AC-EDIT-17 測試通過。[after: 3.1]
- [x] 3.3 最長距離端點 `GET /activities/max-distance`（The max distance endpoint returns the user's longest record distance），註冊在 `/activities/{id}` 之前。驗證：`historyFilters.test.ts` 的 AC-HIST-14 測試通過。[after: 2.1]

## 4. 批次刪除與還原

- [x] 4.1 批次重算以 recomputeAffectedDays 的多筆版本計算：`recomputeBatch` 與 `recomputeDay` 支援多筆 primary。驗證：`supabase/functions/_shared/recompute.test.ts` 新增「同一天兩筆一起移除只重算一次並排除兩筆」測試在 `npm test` 通過。
- [x] 4.2 Batch delete and batch restore change all records in one transaction without versions：`POST /activities/batch-delete`、`POST /activities/batch-restore`，依「批次的版本號與錯誤處理」檢查 not_found 與略過規則，以「批次寫入用 save_activity_batch 在單一交易中依序呼叫 save_activity_results」寫入。驗證：`supabase/tests/batchActivities.test.ts` 的 AC-EDIT-13、14、15、18 測試通過。[after: 1.2, 2.1, 4.1]

## 5. 收尾

- [x] 5.1 依 `supabase/README.md` 先推 migration 到驗證用專案，`npm run test:db -- --mode verify` 全部通過；`npm run lint`、`npm run format:check`、`npm run typecheck`、`npm test` 通過。NFR-COM-02（只能存取自己的資料）以 AC-EDIT-18 與 list_activities 測試確認。[after: 3.2, 3.3, 4.2]
  - 結果（2026-12-16，dev `1c3fba1`，含 #128 修正）：`test:db -- --mode verify` 214 項中 213 項通過；`historyFilters.test.ts`、`batchActivities.test.ts` 全部通過。唯一失敗的是 `trends.test.ts` 的 AC-TRD-11：migration `20261214010000_add_activity_count_by_type` 讓回應多了 `activityCountByType`，測試仍用 `toEqual` 比對舊欄位，與本 change 無關。#104 當時的 1 項失敗（`computeFunctions.test.ts`）同樣與本 change 無關。
