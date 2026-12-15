## Why

#80 決定 GPS 即時紀錄列入 MVP（12/14），並在結束時一次上傳整段軌跡、暫停時段與結束原因（規格 PR #88）。目前後端只有手動輸入與 GPX 匯入兩個新增端點，前端 #82 沒有地方上傳 GPS 紀錄；暫停時段也沒有地方儲存，重算時一律當成沒有暫停。

涵蓋的規格：

- `docs/specs/02-activity/recording.md`：FR-REC-04、FR-REC-16、FR-REC-17、FR-REC-18、FR-REC-19、FR-REC-21、FR-REC-22；NFR-REC-01、NFR-REC-06；AC-REC-08（後端部分）、AC-REC-18（後端部分）、AC-REC-19、AC-REC-20、AC-REC-21、AC-REC-22、AC-REC-23、AC-REC-24、AC-REC-25（後端部分）
- `docs/specs/02-activity/README.md`：Activity.id、Activity.source、Activity.endReason、Activity.pauses、Activity.movingSec
- `docs/specs/02-activity/calories.md`：FR-KCAL-08、AC-KCAL-09（由 #29 的計算提供，本 change 經由上傳端點驗證）
- `docs/specs/shared/import-mapping.md`「網頁 GPS（web_gps）」
- `docs/specs/shared/api-errors.md`：`duration_too_short`、`not_found`、`invalid_request`
- `docs/specs/shared/nfr-common.md`：NFR-COM-02、NFR-COM-03、NFR-COM-12

## What Changes

- 新增 `POST /api/v1/activities/gps`：上傳一筆已結束的網頁 GPS 紀錄（`source = web_gps`），內容為前端產生的 `id`、類型、開始與結束時間、`endReason`、`pauses`、欄式軌跡，以及選填的標題、心情、標籤。驗證後計算並建立紀錄，回應格式與手動輸入、GPX 匯入相同。
- 同一個 `id` 重送時回傳已建立的那一筆，不建第二筆、不回 `possible_duplicate`；`id` 已被其他使用者使用時回傳 `not_found`。
- 驗證：未滿 10 分鐘回傳 `duration_too_short`；超過 12 小時、暫停時段重疊或超出紀錄範圍、`idle_auto` 的結束時間晚於最後一個定位點時回傳 `invalid_request`，都不建立紀錄。
- 軌跡依 NFR-REC-06 的小數位數在後端再四捨五入一次後儲存。
- 資料庫：`activities` 新增 `pauses` 欄位；`end_reason` 接受 `max_duration`；`save_activity_results` 寫入 `end_reason` 與 `pauses`；`get_compute_context` 回傳每筆紀錄的 `pauses`。
- 重算（編修、隱藏、刪除、還原觸發）把存下來的 `pauses` 傳給 #29 的 `computeActivity`，取代目前的空陣列。
- `src/types/enums.ts` 的 `endReasonSchema` 加上 `max_duration`；`src/types/api/activities.ts` 新增上傳的請求 schema 與 12 小時上限常數。

## Non-Goals (optional)

詳見 design.md 的 Goals / Non-Goals。

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `api-endpoints`: 新增 GPS 紀錄上傳端點的需求（驗證、重送回傳同一筆、別人的 id 回傳 not_found），以及重算沿用儲存的暫停時段。

## Impact

- 跨模組影響：運動紀錄（新增紀錄方式）；紀錄編修（重算時沿用暫停時段）。會員、紀錄查閱、通知、徽章：無（列表與詳情沿用既有端點，徽章判斷沿用暫時實作）。
- 依賴：#29（PR #91）的 `computeActivity` 已支援 `pauses` 與 `signal_lost`；本分支從 `feat/29-kcal-effort-compute` 切出，應在 #91 之後合併。
- 程式：supabase/functions/api/routes/activities.ts、supabase/functions/api/services/activityWrites.ts、新檔 supabase/functions/_shared/gpsUpload.ts、supabase/functions/_shared/activityStore.ts、supabase/functions/_shared/createActivity.ts、supabase/functions/_shared/changeActivity.ts、supabase/functions/_shared/recompute.ts、src/types/enums.ts、src/types/api/activities.ts。
- 資料庫：新 migration（supabase/migrations/）。
- 測試：新檔 supabase/functions/_shared/gpsUpload.test.ts、supabase/tests/gpsUpload.test.ts；supabase/functions/_shared/recompute.test.ts 補暫停沿用。
- API：`/api/v1` 新增路由，屬於向下相容的擴充。前端 #82 使用。
