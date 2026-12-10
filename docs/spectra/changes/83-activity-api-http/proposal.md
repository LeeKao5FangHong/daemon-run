涵蓋的規格（docs/specs）：

- `02-activity/recording.md`：FR-REC-01、FR-REC-04、FR-REC-06、FR-REC-13、FR-REC-15；AC-REC-01、AC-REC-02、AC-REC-13、AC-REC-14
- `03-record-view/history.md`：FR-HIST-01..05、FR-HIST-08、FR-HIST-09、FR-DTL-01..05；AC-HIST-01..06、AC-DTL-01、AC-DTL-03、AC-DTL-04
- `04-record-edit/record-edit.md`：FR-EDIT-01、FR-EDIT-02、FR-EDIT-07、FR-EDIT-08、FR-EDIT-11、FR-EDIT-12、NFR-EDIT-02；AC-EDIT-01、AC-EDIT-02、AC-EDIT-06、AC-EDIT-07、AC-EDIT-08、AC-EDIT-10
- `shared/nfr-common.md`：NFR-COM-02（存取他人資源回 404）、NFR-COM-08（載入與錯誤提示）
- `03-record-view/trends.md`：FR-TRD-05（建立結果的 `brokenRecords`）

## Why

紀錄的新增、列表、詳情、編修畫面目前都接在 `sampleActivityApi`（`src/features/history/api.sample.ts`）的固定範例資料上，使用者存下的紀錄不會進資料庫。後端的 `/api/v1/activities`、`/api/v1/tags` 已經上線，MVP（12/14）前要讓紀錄流程前後端串通。另外 #31 的結果畫面需要建立後的熱量、打破的個人紀錄與徽章，但 `createActivity` 目前只回傳 id。

## What Changes

- `ActivityApi.createActivity` 的回傳由新紀錄 id 改為 `{ activityId, kcal, brokenRecords, badges }`（沿用 `src/types/api/activities.ts` 的 `CreatedActivityResponse` 欄位），`api.sample.ts` 一併回傳這些欄位，呼叫端（`useCreateActivity`、`CreateRecordPage` 與其測試）跟著調整。這部分不等 #79，先做，讓 #31 能用範例資料開發結果畫面。
- 新增 `src/features/history/api.http.ts`：以 `src/lib/apiClient.ts` 實作 `ActivityApi`，回應用 `src/types/api/` 的 Zod schema 驗證，並把 API 的欄位（`hidden`、`elapsedSec`、`tags`、`snapshot`、`segments[].startT`…）轉成前端型別（`isHidden`、`endedAt`、`tagNames`、`weightKg`、`segments[].startAt`…）。
  - 現有端點即可完成：`getActivity`、`getTags`、`createActivity`（`POST /tags` 取得標籤 id 後呼叫 `POST /activities/manual`）、`updateActivity`（`PATCH /activities/{id}`，非手動紀錄不送時間、時長、距離、爬升）、`setHidden`（`POST /activities/{id}/hide|unhide`）、`deleteTag`。
  - 依賴 #79：`getActivities` 的關鍵字、多選類型、心情、距離範圍、日期區間、排序參數與「最近刪除」的分頁；`getMaxDistanceM`；`deleteActivities`、`restoreActivities` 的批次端點。
- `activityApi` 在所有方法都接上 HTTP 後才由 `sampleActivityApi` 切換為 `httpActivityApi`；在那之前畫面維持範例資料，不出現「一半真資料、一半範例」的狀態。
- 錯誤處理：409 `conflict`、404 `not_found`、網路錯誤都以 `ApiError` 交給畫面，沿用現有的「紀錄已被更新，請重新載入」、「找不到這筆紀錄」與重試提示；回應不符 schema 時丟出 `ApiError(status, 'unknown')`。
- 測試：切換後，原本直接呼叫範例實作的元件測試改為在測試設定中明確使用範例資料或 `vi.spyOn(activityApi, …)` 的 mock，前端測試不連後端。

## Non-Goals

（詳見 design.md 的 Goals / Non-Goals）

## Capabilities

### New Capabilities

- `activity-http-client`: 前端以 HTTP 呼叫 `/api/v1` 的紀錄與標籤端點，包含建立結果的回傳欄位、API 與前端型別的轉換、錯誤轉換與回應驗證。

### Modified Capabilities

（無）

## Open Questions

已由使用者決定（2026-12-10），細節見 design.md：

- 熱量明細：由 #29 在 EffortSnapshot 多存每個速度區間的明細（速度範圍、分鐘數、MET、熱量），本 change 直接使用（FR-DTL-02、AC-DTL-01）。
- 詳情的 `snapshot` 為 null：已計算的紀錄一定有快照，視為錯誤，顯示錯誤與重試（NFR-COM-08）。
- FR-HIST-06（日期區間）與 FR-EDIT-10（批次刪除）在目前 docs/specs 仍為「後續」，依賴 #79 的任務等 #79 的 docs PR 改為 MVP 後才開始。

## Impact

- 跨模組影響：
  - 會員：無
  - 運動紀錄：`src/features/record/components/CreateRecordPage.tsx` 與其測試改用新的建立回傳值；#31 的結果畫面使用 `createActivity` 的回傳
  - 紀錄查閱：列表、詳情改讀真實資料（切換後）
  - 紀錄編修：編輯、隱藏、刪除、還原、刪除標籤改走 API（切換後）
  - 通知：無
  - 徽章：只把建立結果的 `badges` 交給畫面，不改徽章邏輯
- 程式：src/features/history/api.ts、src/features/history/api.http.ts（新增）、src/features/history/api.sample.ts、src/features/history/types.ts、src/features/history/hooks/useCreateActivity.ts、src/test/setup.ts，以及呼叫 `activityApi` 的元件測試
- API：只呼叫既有端點與 #79 新增的端點；不修改 `/api/v1` 的契約，`src/types/api/` 只在 #79 提供新 schema 時引用
- 相依：#79（`79-history-list-backend`）合併後才能完成列表、最長距離與批次刪除／還原，並切換 `activityApi`；#29（熱量與努力值計算）提供快照的速度區間熱量明細
- 套件：無新增
