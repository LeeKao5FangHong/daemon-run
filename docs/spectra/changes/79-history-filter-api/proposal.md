涵蓋的規格：

- `docs/specs/03-record-view/history.md`：FR-HIST-02、03、04、06、08、12、13、14、15、16；AC-HIST-09、10、11、12、13、14、15、16
- `docs/specs/04-record-edit/record-edit.md`：FR-EDIT-08、10、13；NFR-EDIT-02、03；AC-EDIT-13、14、15、16、17、18
- `docs/specs/shared/nfr-common.md`：NFR-COM-02（只能存取自己的資料）

## Why

前端 #83 的 `httpActivityApi` 已合併，但歷史列表的搜尋、多選篩選、距離與日期範圍、排序、「最近刪除」的條件與分頁、批次刪除與還原、最長距離都沒有對應端點，畫面只能用範例資料。MVP（12/14）要完成「開始 → 紀錄 → 結束 → 查閱」，查閱這一段需要這些端點。

## What Changes

- `GET /api/v1/activities` 新增查詢參數：`keyword`（標題與標籤名稱，`#` 開頭只比對標籤）、`types`（多選）、`moods`（多選）、`minDistanceM`／`maxDistanceM`、`fromDate`／`toDate`（使用者時區日期，含兩端）、`sort`（六種排序）。既有的 `type`、`tagIds`、`includeHidden`、`cursor`、`limit` 保留。排序沒有數值的紀錄排最後，同值依開始時間新到舊；游標包含排序值，跨批次不重複、不遺漏。
- `GET /api/v1/activities/deleted` 接受與列表相同的條件、排序與分頁，回應新增 `nextCursor`，每筆仍帶 `remainingDays`。
- 新增 `GET /api/v1/activities/max-distance`：自己未刪除紀錄（含已隱藏）的最長距離（公尺），沒有時為 0。
- 新增 `POST /api/v1/activities/batch-delete` 與 `POST /api/v1/activities/batch-restore`：帶 `ids`，不帶版本號；整批在同一個資料庫交易寫入、每筆留編修紀錄、重算受影響日期的後續紀錄與每日彙總。含不存在或不屬於自己的 id（還原時另含已滿 30 天）時整批回 `not_found`；批次刪除時已刪除的 id 略過，批次還原時未刪除的 id 略過。
- 新增資料庫函式 `list_activities`（以使用者權限執行，受 RLS 限制）與 `save_activity_batch`（只給 service role，在一個交易內依序呼叫 `save_activity_results`）。
- Zod schema 更新於 `src/types/api/activities.ts`。

## Non-Goals

- 熱量範圍篩選：`docs/specs/00-overview.md` 標為「待決定」。
- 月曆檢視（FR-HIST-07）、多選批次隱藏、合併與拆分（FR-EDIT-14）：標為「後續」。
- 前端串接（`src/features/history/api.http.ts` 改用新參數與端點）：由 #83 完成。
- 依日期分段標題（FR-HIST-17、AC-HIST-17）、條件保留在網址（FR-HIST-16 後半）、三種類型全選自動回到「全部」的畫面行為：屬前端，由 #33／#83 處理；API 對三種全選與不篩選回傳相同結果。

## Capabilities

### New Capabilities

（無）

### Modified Capabilities

- `api-endpoints`：列表新增搜尋、多選篩選、距離與日期範圍、排序與排序游標；「最近刪除」支援相同條件與分頁；新增最長距離、批次刪除、批次還原端點。
- `data-schema`：新增 `list_activities` 與 `save_activity_batch` 資料庫函式。

## Impact

- 跨模組影響：紀錄查閱（列表、最近刪除）、紀錄編修（批次刪除與還原）；會員、運動紀錄、通知、徽章：無（批次還原不回傳徽章，`evaluateBadges` 目前尚未實作）。
- Affected code:
  - supabase/migrations/（新增 list_activities、save_activity_batch）
  - supabase/functions/api/routes/activities.ts
  - supabase/functions/api/services/activityReads.ts
  - supabase/functions/api/services/activityWrites.ts
  - supabase/functions/_shared/recompute.ts
  - supabase/functions/_shared/activityStore.ts
  - src/types/api/activities.ts
  - supabase/tests/
- API：`/api/v1` 內相容的變更（新增選填參數、新增路由、回應新增欄位）。`/activities/deleted` 改為分頁（每頁預設 20 筆），舊用法只會拿到第一頁。

## Open Questions

- 日期區間篩選以紀錄的 `local_date`（紀錄當下的使用者時區）比對；規格寫「台灣時間」，使用者時區不是台北時兩者不同。MVP 使用者時區預設為台北，先用 `local_date`。
- 只輸入 `#`（後面沒有文字）時規格沒有說明，先視為不搜尋。
- FR-EDIT-13 要「最近刪除」支援 FR-HIST-04（顯示已隱藏），所以已隱藏又刪除的紀錄預設不出現在「最近刪除」；是否符合預期需確認。
- 批次還原時含未刪除的 id，規格只寫批次刪除略過已刪除者；先比照略過。
