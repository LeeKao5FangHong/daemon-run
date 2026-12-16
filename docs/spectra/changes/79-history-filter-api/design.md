## Context

`GET /activities` 目前只接受單一 `type`、`tagIds`、`includeHidden` 與游標，固定新到舊；查詢用 supabase-js 的 PostgREST 查詢組成。`GET /activities/deleted` 一次回傳全部、沒有條件。刪除與還原只有單筆的 `POST /activities/{id}/{action}`，要帶版本號，寫入走 `saveActivityChange` → `save_activity_results`（一筆紀錄一次 RPC、一個交易）。

PR #89 合併後的規格要求：關鍵字（標題或標籤名稱，`#` 開頭只比對標籤）、多選類型與心情、距離範圍、日期範圍、六種排序且跨批次不重複不遺漏、「最近刪除」同樣支援；批次刪除與還原在同一筆交易、不檢查版本號。

## Goals / Non-Goals

**Goals:**

- 列表與「最近刪除」共用同一套條件、排序與游標分頁。
- 批次刪除、批次還原整批原子化，並沿用現有重算流程維持當日累計與每日彙總正確。
- `/api/v1` 只做相容變更。

**Non-Goals:**

- 熱量範圍篩選（待決定）、批次隱藏（後續）。
- 前端串接（#83）、依日期分段與網址保存（前端）。

## Decisions

### 列表查詢改用資料庫函式 list_activities

關鍵字要同時比對標題與標籤名稱（OR 橫跨關聯表），排序要「沒有數值排最後、同值依開始時間新到舊」並以排序值做游標。PostgREST 的 `or()` 無法跨關聯表組出「標題符合或任一標籤名稱符合」，所以改寫成 SQL 函式 `public.list_activities(...)`：`security invoker`，用使用者 token 的 client 以 RPC 呼叫，受 RLS 限制，另外在函式內以 `auth.uid()` 限定本人。回傳依排序排好的 jsonb 陣列（`jsonb_agg ... order by`），避免依賴 SRF 的輸出順序。

替代方案：在 Edge Function 先查符合關鍵字的標籤 id 再組 `or()`——標題與標籤 id 的 OR 仍然跨表，需要兩次查詢再合併，分頁會錯；放棄。

### 排序游標帶排序值與開始時間字串

游標是 base64url 的 JSON：`{ sort, v, at, id }`。`v` 是排序值（距離或熱量）的資料庫文字表示，`at` 是 `started_at` 的資料庫文字表示，都不經過 JS number／Date 轉換，避免 numeric 與微秒精度在來回時失真造成重複或遺漏。游標的 `sort` 與請求不同時回 `invalid_request`。函式的 keyset 條件：

- `default`：`(started_at, id) < (at, id)`；`startAsc`：`(started_at, id) > (at, id)`。
- 距離、熱量：游標有值時，取「值為 null」或「值在後面」或「值相同且 `(started_at, id) < (at, id)`」；游標值為 null 時只取「值為 null 且 `(started_at, id) < (at, id)`」。

舊格式游標（`<ms>.<uuid>`）不再接受，回 `invalid_request`；前端只會帶上一頁回應的游標。

### 日期範圍以 local_date 比對

`fromDate`／`toDate` 為 `YYYY-MM-DD`，與紀錄的 `local_date`（紀錄時使用者時區的日期）比較，兩端都包含。MVP 時區預設台北，結果與「台灣時間」相同；差異列為 Open question。

### 關鍵字比對規則

去除前後空白；空字串不搜尋。`#` 開頭時取 `#` 之後再去除空白的文字只比對標籤名稱，之後為空則不搜尋。比對用 `ILIKE '%…%'`，`\`、`%`、`_` 先跳脫，不分大小寫、部分符合。

### 批次寫入用 save_activity_batch 在單一交易中依序呼叫 save_activity_results

新增 `public.save_activity_batch(p_payloads jsonb)`：依序對每個 payload 呼叫既有的 `save_activity_results`，整個函式是同一個交易，任何一筆失敗（例如 `P0404`）就全部回滾。只給 service role。Edge Function 組 payload：

1. 每筆要變更的紀錄一個 payload：`activity`（`deletedAt` 改變，`expectedVersion` 為剛讀到的版本）、`edit`（`deletedAt` 的改前改後）；批次還原時同時帶這筆自己的重算結果（`expectedVersion: null`），讓編修紀錄連到新快照。
2. 最後一個 payload：其他受影響紀錄的重算結果與 `refreshDates`。

替代方案：迴圈呼叫單筆 `saveActivityChange`——無法整批回滾，違反 FR-EDIT-10；放棄。

### 批次重算以 recomputeAffectedDays 的多筆版本計算

新增 `recomputeBatch(changes)`：受影響日期為所有變更前後日期的聯集；每一天從 `get_compute_context` 的紀錄去掉所有變更中的紀錄、加入變更後仍計入的紀錄，從當天最早的變更開始時間重算。`recomputeDay` 的 `primary` 擴充為可接受多筆，批次還原的每筆都是 primary（原因 `recompute`、`expectedVersion: null`）。

### 批次的版本號與錯誤處理

請求不帶版本號（FR-EDIT-08、10）。服務端讀取每筆目前狀態後用讀到的版本寫入；讀取與寫入之間被別人改過時回 `conflict`（409），機率極低，屬於並行寫入保護而非「依據的版本過期」。

- 批次刪除：任一 id 不存在或不屬於本人 → `not_found`，全部不變；已刪除者略過（不寫入、不留編修紀錄）。
- 批次還原：任一 id 不存在、不屬於本人，或已刪除滿 30 天 → `not_found`；未刪除者略過。
- `ids` 1–100 個 UUID，重複的 id 只處理一次。

### 最長距離端點

`GET /activities/max-distance` 回 `{ maxDistanceM }`：本人未刪除、非 recording 狀態（含已隱藏）紀錄的最大 `distance_m`，沒有時為 0。進位到 0.1 km 與「10 km 取大」由前端處理（前端介面 `getMaxDistanceM` 回傳公尺）。

## Implementation Contract

**Behavior / interface**

- `GET /api/v1/activities` 與 `GET /api/v1/activities/deleted` 查詢參數（皆選填）：`keyword`、`types`（逗號分隔 walk,run,ride）、`type`（舊參數，與 `types` 合併）、`moods`（逗號分隔 happy,neutral,sad）、`tagIds`（逗號分隔 UUID）、`includeHidden`（"true"/"false"）、`minDistanceM`、`maxDistanceM`（公尺，非負數）、`fromDate`、`toDate`（YYYY-MM-DD）、`sort`（`default`、`startAsc`、`distanceDesc`、`distanceAsc`、`kcalDesc`、`kcalAsc`，預設 `default`）、`cursor`、`limit`（1–50，預設 20）。回應 `{ items, nextCursor }`；`/deleted` 的每筆另帶 `deletedAt`、`remainingDays`。
- `GET /api/v1/activities/max-distance` → `{ maxDistanceM: number }`。
- `POST /api/v1/activities/batch-delete`、`POST /api/v1/activities/batch-restore`，body `{ ids: string[] }` → `{ activityIds: string[] }`（實際變更的 id，依請求順序）。需要 `X-Requested-With`。

**Failure modes**：參數格式錯誤、游標錯誤或與 `sort` 不符 → 400 `invalid_request`；批次含不存在／他人／（還原）已滿 30 天 → 404 `not_found`，資料不變；未登入 → 401。

**Acceptance**：`supabase/tests/` 中名稱帶 AC 編號的測試（AC-HIST-09..16、AC-EDIT-13..18）在 `npm run test:db -- --mode verify` 通過；`src/types/api/activities.test.ts` 的 schema 測試在 `npm test` 通過；`npm run lint`、`npm run format:check`、`npm run typecheck` 通過。

**In scope**：上述端點、schema、migration、測試。**Out of scope**：前端 `api.http.ts` 串接與畫面、熱量範圍篩選、批次隱藏、單筆刪除與還原端點的行為（維持帶版本號）。

## Risks / Trade-offs

- [Risk] 關鍵字 `ILIKE '%…%'` 無法用索引 → MVP 每人紀錄量小（估計數百筆內，未實測），先接受；資料量大時再加 pg_trgm 索引。
- [Risk] 批次重算時一天內紀錄多、軌跡大時請求變慢 → 批次上限 100 筆；service role 的逾時已調高（20261204010000）。
- [Risk] `/activities/deleted` 改為分頁，舊用法只拿到前 20 筆 → 前端尚未串接此端點（#83 等本 PR），無既有使用者受影響。
- [Trade-off] 已隱藏的紀錄在「最近刪除」預設不顯示（依 FR-EDIT-13 引用 FR-HIST-04）→ 列為 Open question。

## Migration Plan

新增一個 migration（只新增函式，不改資料表）。先推到驗證用專案跑 `test:db`，PR 合併後由組員推到 dev 專案。回滾：drop 兩個新函式並部署舊版 `api`。

## Open Questions

- 日期範圍：`local_date`（使用者時區）與規格「台灣時間」在非台北時區時不同。
- 只輸入 `#` 時的行為規格未定義，先視為不搜尋。
- 已隱藏又刪除的紀錄是否預設出現在「最近刪除」。
- 批次還原含未刪除的 id 時略過（規格只寫批次刪除的略過規則）。
