## Context

- `src/features/history/api.ts` 定義 `ActivityApi`，目前 `activityApi = sampleActivityApi`（`api.sample.ts`，模組內的可變範例資料）。Hook（`useActivities`、`useActivity`、`useCreateActivity`、`useUpdateActivity`、`useSetHidden`、`useDeleteActivities`、`useRestoreActivities`、`useDeleteTag`、`useMaxDistance`、`useTags`）都只呼叫 `activityApi`。
- `src/lib/apiClient.ts` 已提供 `/api/v1` 呼叫：帶 Cookie 與 `X-Requested-With`、失敗轉 `ApiError`（`fromFunctionResponse` 解析 `{ error: { code } }`；`fetch` 失敗為 `ApiError(0, 'network')`）、傳入 schema 時用 Zod 驗證，不符時丟 `ApiError(status, 'unknown')`。`src/features/notify/api.http.ts` 是現有的 HTTP 實作範例。
- 後端現有端點（`supabase/functions/api/routes/activities.ts`、`tags.ts`）：
  - `GET /activities`：只支援 `type`（單選）、`includeHidden`、`tagIds`、`cursor`、`limit`
  - `GET /activities/deleted`：沒有篩選、排序與分頁
  - `GET /activities/{id}`、`POST /activities/manual`、`POST /activities/import-gpx`、`PATCH /activities/{id}`、`POST /activities/{id}/{hide|unhide|delete|restore}`（單筆，需帶 `version`）
  - `GET /tags`、`POST /tags`（同名回傳既有標籤 200，新建 201）、`DELETE /tags/{id}`
- `PATCH /activities/{id}` 對非手動紀錄只要 `changes` 含 `startedAt`、`elapsedSec`、`distanceM`、`ascentM` 任一鍵就回傳 `field_read_only`，即使值沒變（`activityWrites.ts` 的 `updateActivity`）。
- #79 會新增：列表的 `keyword`、`types`、`moods`、`minDistanceM`／`maxDistanceM`、`fromDate`／`toDate`、`sort`；「最近刪除」的同樣條件與分頁；最長距離；批次刪除與批次還原（不帶版本號，批次還原任一筆不可還原則整批 404）。端點路徑與 schema 以 #79 合併後的 `src/types/api/` 與 OpenAPI 為準。
- 前端型別（`src/features/history/types.ts`）與 API 回應（`src/types/api/activities.ts`）欄位不同：`hidden`↔`isHidden`、`endedAt` 可為 null、`elapsedSec`、`tags`↔`tagNames`、`snapshot.weightKgUsed`↔`weightKg`、`segments[].startT/endT`↔`startAt/endAt`、`snapshot.kcalByMet`↔`kcalBreakdown`。
- 有 72 處 `vi.spyOn(activityApi, …)`，其中部分測試不給 mock 值、直接呼叫範例實作（例如 `CreateRecordPage.test.tsx` 建立成功的測試）。

## Goals / Non-Goals

**Goals:**

- `createActivity` 回傳建立結果（`activityId`、`kcal`、`brokenRecords`、`badges`），範例資料同步，讓 #31 的結果畫面現在就能開發。
- 以 `apiClient` 實作完整的 `httpActivityApi`，回應以 Zod 驗證並轉為前端型別；元件與 Hook 不需要修改就能改讀真資料。
- 409 `conflict`、404 `not_found`、網路錯誤沿用畫面現有的提示。
- 切換後前端測試仍不連後端。

**Non-Goals:**

- 不修改後端端點或 `src/types/api/` 的既有 schema；#79 負責新增列表參數與批次端點，#29 負責在快照加上速度區間的熱量明細。
- 不做 GPX 匯入的前端串接（`POST /activities/import-gpx`），`ActivityApi` 目前沒有這個方法，屬匯入流程的工作。
- 不做路線地圖：FR-DTL-06 為「後續」，API 也沒有軌跡點；HTTP 實作的 `route` 一律為 null。
- 不做 #31 的結果畫面本身，只提供回傳值。
- 不在前端計算熱量（NFR-KCAL-01），不要求、不顯示努力值（FR-EFF-05）。

## Decisions

### createActivity 回傳建立結果

`ActivityApi.createActivity(input: NewActivity): Promise<CreatedActivity>`，`CreatedActivity` 在 `src/features/history/types.ts` 定義為 `Pick<CreatedActivityResponse, 'activityId' | 'kcal' | 'brokenRecords' | 'badges'>`（型別來源為 `src/types/api/activities.ts`，不另寫一份欄位）。不含 `version`：建立後畫面不直接編修，需要時由詳情重新讀取。範例實作回傳新 id、以範例公式算出的 `kcal`、`brokenRecords: []`、`badges: []`，並提供一個可讓測試指定 `brokenRecords`／`badges` 的方式由 `vi.spyOn(...).mockResolvedValue` 達成（不在範例裡加隨機徽章）。`useCreateActivity` 的 `mutateAsync`／`onSuccess` 把這個物件交給呼叫端。

替代方案：只回傳 id、結果畫面再查詳情 → 拿不到 `brokenRecords` 與 `badges`（只在建立當下產生），所以不採用。

### HTTP 實作放在 api.http.ts 並轉換欄位

依 react-patterns.md 的分層：`src/features/history/api.http.ts` 匯出 `httpActivityApi: ActivityApi`，用 `apiClient` 與 `src/types/api/activities.ts` 的 schema。API 型別到前端型別的轉換寫成同檔的純函式（`toActivitySummary`、`toActivityDetail`），單獨測試。對應規則：

| 前端欄位 | 來源 |
| --- | --- |
| `isHidden` | `hidden` |
| `endedAt` | `endedAt ?? startedAt + elapsedSec * 1000` |
| `tagNames` | `activity.tags[].name` |
| `weightKg` | `snapshot.weightKgUsed`（`snapshot` 為 null 時視為錯誤，見「詳情沒有快照時視為錯誤」） |
| `kcalBreakdown` | #29 在快照新增的速度區間明細（見「熱量明細使用 #29 的速度區間明細」） |
| `segments[]` | `{ idx, startAt: startT, endAt: endT, status }` |
| `route` | 一律 null（FR-DTL-06 後續） |
| `edits` | `edits`（API 已是新到舊） |
| `remainingDays` | 只在「最近刪除」的項目帶 |

替代方案：讓 Hook 直接使用 API 型別（react-patterns.md 範例的寫法）→ 要同時改所有元件與 72 處測試，超出這張的範圍，所以先在實作層轉換。

### 熱量明細使用 #29 的速度區間明細

前端 `KcalBreakdownRow` 每列需要速度上下限、時長、MET、熱量（FR-DTL-02、AC-DTL-01），目前 `snapshot.kcalByMet` 只有「MET → 熱量」。決定由 #29（熱量與努力值計算）在 EffortSnapshot 多存每個速度區間的明細（速度範圍、分鐘數、MET、熱量），並透過 `GET /activities/{id}` 的回應提供；#83 直接把它轉成 `kcalBreakdown`，欄位名稱與單位以 #29 合併後的 `src/types/api/activities.ts` 為準（分鐘數轉成 `durationSec`）。前端不從 `kcalByMet` 自行推算或補欄位。這個轉換任務依賴 #29。

替代方案：前端只顯示 MET 與熱量、速度與時長留空 → 與現有 `KcalBreakdownTable` 及 FR-DTL-02 的明細內容不一致，所以不採用。

### 詳情沒有快照時視為錯誤

已計算的紀錄一定有快照。`GET /activities/{id}` 回傳 `snapshot: null` 時，`getActivity` 丟出 `ApiError(200, 'unknown')`，詳情頁走既有的錯誤畫面，以一般用語說明並提供重試（NFR-COM-08），不顯示部分資料或 0。

替代方案：顯示「計算中」→ 規格沒有這種狀態，且建立與編修端點都在回應前完成計算，所以不採用。

### 建立紀錄時先以 POST /tags 取得標籤 id

`NewActivity` 帶 `tagNames`，而 `POST /activities/manual` 與 `PATCH` 收 `tagIds`。實作對每個標籤名稱呼叫 `POST /tags`（同名回傳既有標籤，所以不會重複，符合 AC-REC-14），再以取得的 id 呼叫建立或編修。`elapsedSec = (endedAt - startedAt) / 1000`。建立只走 `/activities/manual`；`source` 不是 `manual` 時丟出錯誤，避免靜默送錯端點。

替代方案：請後端接受 `tagNames` → 要改 `/api/v1` 契約，不在這張的範圍。

### 編修非手動紀錄時不送軌跡欄位

`updateActivity` 送出 `{ version, changes }`；`input.source !== 'manual'` 時 `changes` 不含 `startedAt`、`elapsedSec`、`distanceM`、`ascentM`，避免後端回 `field_read_only`（FR-EDIT-02）。手動紀錄送完整欄位。`setHidden` 對應 `POST /activities/{id}/hide` 或 `unhide`，帶 `version`。

### 錯誤直接沿用 apiClient 的 ApiError

`httpActivityApi` 不自行 catch：`conflict`（409）、`not_found`（404）、`network`（status 0）、`duration_too_short`（422）都由 `apiClient` 轉成 `ApiError` 往上丟。畫面已有的判斷（`EditRecordForm`、`ActivityDetailPage` 以 `code === 'conflict'` 顯示「紀錄已被更新，請重新載入」；詳情 404 顯示「找不到這筆紀錄」）不改。實作只確認這些路徑在 HTTP 版也成立，並補上測試。

### 依賴 #79 的方法在 #79 合併後實作

`getActivities` 的新篩選與排序、`getActivities({ deleted: true })` 的篩選與分頁、`getMaxDistanceM`、`deleteActivities`、`restoreActivities` 等 #79 的端點與 schema 合併後才實作，直接使用 #79 加進 `src/types/api/` 的 schema。這些任務在 tasks.md 標為依賴 #79。

替代方案：先用現有單筆端點逐筆刪除／還原（需要版本號）→ 與 #79「批次不帶版本號、整批 404」的決定不一致，之後還要重寫，所以不採用。

### 全部方法完成後才切換 activityApi

`activityApi` 維持 `sampleActivityApi`，直到 `httpActivityApi` 的每個方法都完成，才改為 `export const activityApi: ActivityApi = httpActivityApi`。`api.sample.ts` 保留，供測試與開發使用。

替代方案：用 Proxy 按方法混用兩種實作 → 畫面會出現範例與真實資料混雜（例如列表是假資料、詳情 404），所以不採用。

### 測試預設使用範例實作

切換後，`src/test/setup.ts` 在每個測試前把 `activityApi` 的每個方法 `vi.spyOn(...).mockImplementation` 為 `sampleActivityApi` 的同名方法，並在測試後還原，讓不給 mock 值的既有測試照舊使用範例資料、不發出 `fetch`。`api.sample.ts` 的模組狀態由既有的測試方式處理，不在這張改變。`api.http.ts` 自己的測試用 `vi.spyOn(globalThis, 'fetch')` 或 `vi.spyOn(apiClient, …)` 檢查送出的路徑、參數與轉換結果。

替代方案：逐一改 72 處測試給 mock 值 → 改動大、容易漏，且這些測試本來就是要測畫面行為。

## Implementation Contract

**行為**

- 建立紀錄成功後，呼叫端拿到 `{ activityId, kcal, brokenRecords, badges }`；範例實作也回傳同樣形狀。
- 切換後，列表、詳情、新增、編輯、隱藏、刪除、還原、刪除標籤都讀寫 `/api/v1`；頁面重新整理後資料仍在。
- 不屬於自己或不存在的紀錄：`getActivity` 丟出 `ApiError` status 404、code `not_found`，詳情頁顯示「找不到這筆紀錄」（AC-DTL-04）。
- 版本過期：`updateActivity`、`setHidden` 丟出 code `conflict`，畫面顯示「紀錄已被更新，請重新載入」，資料不變（AC-EDIT-08）。
- 網路失敗：丟出 code `network`，畫面以一般用語提示並可重試（NFR-COM-08）。
- 回應不符 schema，或詳情的 `snapshot` 為 null：丟出 code `unknown`，不把未驗證或不完整的資料交給畫面，詳情頁顯示錯誤與重試。
- 詳情的 `kcalBreakdown` 來自 #29 的速度區間明細，每列有速度上下限、時長、MET、熱量，小計加總等於 `kcal`（AC-DTL-01）。

**介面**

- `ActivityApi.createActivity(input: NewActivity): Promise<CreatedActivity>`，其餘方法簽名不變。
- `httpActivityApi: ActivityApi`（`src/features/history/api.http.ts`）。
- 請求對應：

| 方法 | 端點 | 狀態 |
| --- | --- | --- |
| `getActivity(id)` | `GET /activities/{id}` | 現有；`kcalBreakdown` 依賴 #29 |
| `getTags()` | `GET /tags` | 現有 |
| `createActivity(input)` | `POST /tags`（每個名稱）→ `POST /activities/manual` | 現有 |
| `updateActivity(id, input, version)` | `POST /tags` → `PATCH /activities/{id}` | 現有 |
| `setHidden(id, isHidden, version)` | `POST /activities/{id}/hide`／`unhide` | 現有 |
| `deleteTag(id)` | `DELETE /tags/{id}` | 現有 |
| `getActivities(params)` | `GET /activities`、`GET /activities/deleted` | 依賴 #79 |
| `getMaxDistanceM()` | #79 的最長距離端點 | 依賴 #79 |
| `deleteActivities(ids)` | #79 的批次刪除端點 | 依賴 #79 |
| `restoreActivities(ids)` | #79 的批次還原端點 | 依賴 #79 |

**驗收**

- `api.http.test.ts` 對每個方法驗證送出的方法、路徑、query／body 與轉換後的回傳；錯誤情境驗證 `ApiError` 的 code。
- 測試名稱帶 AC 編號（見 tasks.md）。
- `npm run test`、`npm run lint`、`npm run format:check`、`npm run typecheck` 通過。

**範圍**

- 範圍內：`ActivityApi` 的建立回傳、`api.http.ts`、`api.sample.ts` 的建立回傳、`useCreateActivity` 與呼叫端、`src/test/setup.ts`、切換 `activityApi`。
- 範圍外：後端端點、`src/types/api/` 既有 schema、GPX 匯入串接、#31 結果畫面、路線地圖。

## Risks / Trade-offs

- [#29 延遲，熱量明細無法顯示完整欄位] → 熱量明細轉換是獨立任務，其餘方法不受影響；切換 `activityApi` 前需完成。
- [#79 延遲，切換也延遲] → 建立回傳型別與現有端點的方法先完成並合併；切換是最後一個任務，#79 一合併即可進行。
- [多個標籤時建立前要發多次 `POST /tags`，中途失敗會留下已建立的標籤] → 標籤本身可被重用、可從標籤管理刪除；失敗時整個建立以 `ApiError` 回報，紀錄不會建立。
- [前端型別與 API 型別各一份，可能不同步] → 轉換函式集中在 `api.http.ts` 並有單元測試；回應一律經 schema 驗證。
- [測試預設 mock 為範例實作，可能遮住 HTTP 實作的錯誤] → `api.http.ts` 有獨立測試，直接測 HTTP 版。

## Migration Plan

1. 先合併「建立回傳型別」，讓 #31 使用。
2. 以現有端點完成的方法隨後加入 `api.http.ts`，`activityApi` 仍為範例。
3. #79 合併後補上其餘方法，同一個 PR 切換 `activityApi` 並加上測試預設。
4. 回退：把 `activityApi` 改回 `sampleActivityApi` 即可，介面不變。

## Open Questions

已於 2026-12-10 由使用者決定，沒有未決問題：

- 熱量明細的形狀：由 #29 在快照多存速度區間明細，見「熱量明細使用 #29 的速度區間明細」。
- `snapshot` 為 null：視為錯誤，見「詳情沒有快照時視為錯誤」。
- 規格狀態：FR-HIST-06（日期區間）與 FR-EDIT-10（批次刪除）在目前 dev 的 docs/specs 仍為「後續」；依賴 #79 的任務等 #79 的 docs PR（`docs/79-history-filter-spec`）合併、改為 MVP 後才開始。
