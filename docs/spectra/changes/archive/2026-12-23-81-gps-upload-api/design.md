## Context

- 新增紀錄的端點目前只有 `POST /activities/manual` 與 `POST /activities/import-gpx`（`supabase/functions/api/routes/activities.ts`），兩者都由伺服器產生 id，再經 `saveNewActivity`（`supabase/functions/_shared/createActivity.ts`）計算、重算當日後續紀錄並以 `save_activity_results` 在單一交易寫入。
- #29（PR #91，本分支的基礎）讓 `computeActivity` 接受 `pauses`、對 `source = web_gps` 偵測 `signal_lost`，但 `recomputeDay` 呼叫時一律傳 `pauses: []`，因為暫停還沒有地方存。
- `public.activities` 已有 `end_reason` 欄位，check 只接受 `manual`、`idle_auto`；`save_activity_results` 新增紀錄時不寫 `end_reason`。沒有 `pauses` 欄位。
- `src/types/enums.ts` 的 `endReasonSchema` 只有 `manual`、`idle_auto`。
- `docs/specs/shared/api-errors.md` 沒有專為暫停、12 小時、閒置結束時間設的錯誤代碼；`invalid_request` 的定義是「請求格式錯誤、缺少必填欄位或超出範圍；前端表單已先驗證，正常操作不會出現」。

## Goals / Non-Goals

**Goals:**

- 前端（#82）在結束紀錄時以一次 `POST /api/v1/activities/gps` 上傳，取得與手動輸入、GPX 匯入相同格式的結果。
- 逾時重送同一個 id 不會產生第二筆；別人的 id 不洩漏存在與否。
- 暫停時段存進資料庫，初次計算與之後的重算都扣掉暫停（NFR-COM-12）。
- 1 小時約 3,600 點在 3 秒內回應（NFR-REC-01）。

**Non-Goals:**

- 前端紀錄畫面、IndexedDB 暫存、重送與「有 N 筆紀錄尚未上傳」提示（#82）。
- 放棄紀錄（FR-REC-20）：不呼叫後端，本 change 不需要任何端點。
- 閒置詢問與自動結束的即時偵測（FR-REC-10，前端）；後端只驗證結果。
- 詳情 API 回傳 `pauses` 與 `endReason`：規格的詳情頁（FR-DTL）沒有要求顯示，先不加。
- 新的 ParamSet 版本：見決定「12 小時上限用常數，不新增 ParamSet 版本」。
- 修改 `docs/specs/`；規格缺漏列在 Open Questions。
- 徽章判斷沿用暫時實作的 `evaluateBadges`（#38）。

## Decisions

### 上傳端點與請求格式

`POST /api/v1/activities/gps`，JSON 本文：

| 欄位 | 型別 | 說明 |
| ---- | ---- | ---- |
| id | UUID | 前端開始紀錄時以 `crypto.randomUUID()` 產生，直接當作 Activity.id |
| type | walk / run / ride | |
| startedAt / endedAt | epoch 毫秒 | `endedAt > startedAt` |
| endReason | manual / idle_auto / max_duration | |
| pauses | `{ from, to }[]`（epoch 毫秒） | 沒有暫停為空陣列 |
| track | 欄式軌跡 `{ t, lat, lon, altM, hAccM, vAccM, speedMps }` | 與 `activity_tracks.points` 相同；7 個陣列等長；`altM`、`hAccM`、`vAccM`、`speedMps` 的元素可為 null |
| title / mood / tagIds / note | 選填 | 與手動輸入相同；沒帶標題時存預設標題 |

軌跡用欄式而不是物件陣列：與資料庫儲存格式相同，不必轉換，JSON 也較小。

Zod 的請求層檢查：`lat` 在 ±90、`lon` 在 ±180、`hAccM`、`vAccM` 不小於 0 且小於 1000，`speedMps` 不小於 0 且不大於 999.99（`max_speed_mps` 欄位是 `numeric(6,3)`，四捨五入到 2 位後仍要存得進去；#135 由「小於 1000」改為此上限），點數 2 到 100,000（12 小時每秒一點為 43,200 點，留兩倍以上空間）。回應沿用 `createdActivityResponseSchema`。

### 驗證規則與錯誤代碼

依序檢查，任一失敗就不建立紀錄：

1. 軌跡：7 欄長度相同、`t` 不遞減（請求 schema 的 refine）→ `invalid_request`。
2. `endedAt − startedAt` 超過 12 小時 → `invalid_request`（FR-REC-22）。剛好 12 小時可以。
3. 每個暫停 `from < to`，且在 `[startedAt, endedAt]` 內；依 `from` 排序後相鄰兩段不重疊（前一段的 `to` 不大於下一段的 `from`，首尾相接可以）→ `invalid_request`（FR-REC-17、AC-REC-20）。
4. `endReason = idle_auto` 時 `endedAt` 不晚於最後一個定位點的時間 → 否則 `invalid_request`（FR-REC-19、AC-REC-23）。
5. `endedAt − startedAt − 暫停總長` 未滿 ParamSet 的 `minDurationSec`（600 秒）→ `duration_too_short`（FR-REC-04）。

2～4 用 `invalid_request`：`api-errors.md` 沒有對應代碼，而這些情況只有前端出錯才會發生，符合 `invalid_request` 的定義。不新增代碼，避免動到 `docs/specs/`；已列在 Open Questions。

### 最短時長以扣掉暫停後的時間判斷

規格說「暫停期間不計時」，紀錄中畫面的計時不含暫停，前端判斷「未滿 10 分鐘」也會用這個計時。後端若用含暫停的 `endedAt − startedAt`，會接受前端認為未滿 10 分鐘的紀錄。因此以扣掉暫停後的時間判斷；這比資料庫的 `elapsed_sec >= 600` 嚴格，兩者不衝突。規格沒有明說，列在 Open Questions。

### 12 小時上限用常數，不新增 ParamSet 版本

`src/types/api/activities.ts` 新增 `MAX_RECORDING_SEC = 43_200`，與既有的 `MIN_DURATION_SEC` 相同做法，前後端共用。#81 的任務留言提到把 12 小時放進 ParamSet，但 ParamSet 版本是給「計算結果可重現」用的，12 小時上限不影響計算；新增版本會讓之後的新紀錄都換版本，`supabase/tests/helpers/params.ts` 等測試也要跟著改。訊號中斷門檻已由 #29 放進 `2026-12-10.1`。

### 重送同一個 id 回傳已建立的紀錄

處理順序：

1. 請求 schema 驗證通過後，先以 service role 查 `activities` 中這個 id。
2. 有這筆：
   - 屬於其他使用者 → `not_found`（NFR-COM-02，不區分「不存在」與「別人的」）。
   - 屬於本人但 `source` 不是 `web_gps`，或已刪除 → `not_found`（正常流程不會發生；不回傳已刪除的紀錄給結果畫面）。
   - 其餘 → 回傳 `{ activityId, version, kcal, brokenRecords: [], badges: [] }`，`version`、`kcal` 為目前值，不重新驗證或計算，也不比對本文是否相同。
3. 沒有這筆：驗證、計算、寫入。若兩個請求同時寫入，後到的那個 `save_activity_results` 會因主鍵重複（`23505`）失敗；此時改走第 2 步回傳已建立的紀錄。

重送時 `brokenRecords` 與 `badges` 回傳空陣列：第一次寫入後個人紀錄已包含這筆，無法再判斷「打破了什麼」。要完全相同得另存第一次的回應，MVP 不值得；列在 Risks 與 Open Questions。

### 時間重疊不檢查

GPS 上傳不檢查與既有紀錄的時間重疊，也不回 `possible_duplicate`（FR-REC-21）；重複的唯一判斷依據是 id。

### 軌跡在後端再四捨五入一次

前端會依 NFR-REC-06 四捨五入，後端寫入前再做一次（經緯度 7 位、高度與精度 1 位、速度 2 位），計算也用四捨五入後的軌跡。這樣儲存大小與重算結果不依賴前端版本（NFR-COM-12），成本是一次 O(點數) 的走訪。

### 紀錄欄位由計算區段推得

- `elapsedSec` = `round((endedAt − startedAt) ÷ 1000)`，含暫停。
- 以最新 ParamSet 呼叫 #29 的 `buildSegments`（與初次計算同一個版本）：`distanceM` = 各區段距離加總（`signal_lost` 為 0、暫停不在區段內）；`movingSec` = 非 `idle` 區段秒數加總，也就是扣掉暫停與閒置（README「movingSec 扣掉閒置與暫停」）。
- `ascentM`、`descentM`：走訪 `[startedAt, endedAt]` 內相鄰兩個可用點（偵測訊號中斷時排除精度差的點），跳過跨暫停與間隔不小於中斷門檻的兩點，累計正負高度差；沒有高度時為 0。之後 #170（163-ascent-filter）改為門檻濾波，以 `docs/spectra/specs/ascent-filter/` 為準。
- `avgSpeedMps` = `distanceM ÷ movingSec`（`movingSec` 為 0 時為 0）；`maxSpeedMps` = 範圍內、不在暫停中的可用點 `speedMps` 最大值，沒有任何速度時用區段平均速度的最大值。
- `rawStartedAt` / `rawEndedAt` 等於 `startedAt` / `endedAt`。`idle_auto` 時 `endedAt` 之後的點照樣存進軌跡，但不在計算範圍內。

這些摘要放在新檔 `supabase/functions/_shared/gpsUpload.ts` 的 `summarizeGpsTrack`；驗證放在同檔的 `validateGpsUpload`、四捨五入為 `roundGpsTrack`。三者都是純函式，可直接單元測試。端點流程放在 `supabase/functions/api/services/activityWrites.ts` 的 `uploadGpsActivity`，與其他新增紀錄的服務函式並列。

### 暫停與結束原因的儲存

新 migration：

- `public.activities` 新增 `pauses jsonb not null default '[]'`，check 為陣列；內容 `[{ "from": epochMs, "to": epochMs }]`，與資料模型相同用 epoch 毫秒。
- `end_reason` 的 check 改為 `manual`、`idle_auto`、`max_duration`。
- `save_activity_results` 以 `create or replace` 在新增時寫入 `end_reason`（`endReason`）與 `pauses`；更新時不改這兩欄（編修不能改暫停與結束原因）。
- `get_compute_context` 以 `create or replace` 在每筆紀錄加上 `pauses`。

`ActivityWrite` 新增 `endReason: EndReason | null` 與 `pauses: Pause[]`（手動與 GPX 為 null 與空陣列），`getActivity` 讀出，`DayActivity` 新增 `pauses`；`saveNewActivity`、`saveActivityChange` 把它帶進 `after`，`recomputeDay` 改傳 `activity.pauses`。

### 測試

- `supabase/tests/helpers/buildTrack.ts`：`buildTrack({ startedAt, stepSec, parts })` 依各段速度產生固定、可重現的欄式軌跡；每段可設 `pause`（沒有定位點，並產生對應的暫停時段）、`gap`（沒有定位點，不是暫停）、`hAccM`。單元測試與資料庫測試共用，放在 `supabase/tests/helpers/` 與 `params.ts` 相同位置。
- `supabase/functions/_shared/gpsUpload.test.ts`：驗證規則、四捨五入、摘要欄位、同輸入兩次結果相同。
- `supabase/tests/gpsUpload.test.ts`：經由 Hono app 呼叫端點的整合測試（`npm run test:db -- --mode verify`）。
- `supabase/functions/_shared/recompute.test.ts`：重算時把 `pauses` 傳給計算。

## Implementation Contract

**行為**

- `POST /api/v1/activities/gps` 成功時回應 200 `{ activityId, version, kcal, brokenRecords, badges }`，`activityId` 等於上傳的 `id`；資料庫多一筆 `source = web_gps`、`end_reason` 與 `pauses` 為上傳值、`has_track = true` 的紀錄，以及四捨五入後的軌跡。
- 同一使用者重送同一個 `id`：200，`activityId` 相同，`kcal` 相同，紀錄數不變。
- 其他使用者的 `id`：404 `not_found`，資料不變。
- 編修、隱藏、取消隱藏、刪除、還原觸發的重算，區段仍扣掉該紀錄的暫停。

**介面**

- 請求 schema `createGpsActivityRequestSchema`、型別 `CreateGpsActivityRequest`、常數 `MAX_RECORDING_SEC`、`MAX_TRACK_POINTS` 在 `src/types/api/activities.ts`；`endReasonSchema` 加上 `max_duration`。
- `roundGpsTrack(track: TrackPoints): TrackPoints`、`validateGpsUpload(input, params): void`（丟 `EndpointError`）、`summarizeGpsTrack(input, params): GpsTrackSummary` 在 `supabase/functions/_shared/gpsUpload.ts`。
- `uploadGpsActivity(admin, userId, input): Promise<CreatedActivity>` 在 `supabase/functions/api/services/activityWrites.ts`。
- `get_compute_context` 的每筆紀錄多一個 `pauses` 陣列；`save_activity_results` 的 `activity` 物件多 `endReason`、`pauses` 兩個鍵。

**錯誤**

- `invalid_request`（400）：請求格式、軌跡、12 小時、暫停、閒置結束時間。
- `duration_too_short`（422）：扣掉暫停後未滿 10 分鐘。
- `not_found`（404）：id 屬於其他使用者，或屬於本人但不是 GPS 紀錄或已刪除。
- `profile_required`（409）、`unauthorized`（401）：沿用既有行為。
- 其他資料庫錯誤照既有方式成為伺服器錯誤，不寫入任何資料。

**驗收**

- `npm run test`：`gpsUpload.test.ts`、`recompute.test.ts` 通過。
- `npm run test:db -- --mode verify`：`gpsUpload.test.ts` 的 AC-REC-08、18、19、20、21、22、23、24、25、FR-REC-04、NFR-COM-02、NFR-REC-01 測試通過，既有測試仍通過。
- `npm run lint`、`npm run format:check`、`npm run typecheck` 通過。

**範圍**

- 在範圍內：上述端點、schema、migration、`activityStore.ts`、`createActivity.ts`、`changeActivity.ts`、`recompute.ts` 的暫停傳遞、測試。
- 不在範圍內：前端、詳情 API 欄位、ParamSet 新版本、`docs/specs/`。

## Risks / Trade-offs

- [重送時 `brokenRecords`、`badges` 為空陣列] → 只在第一次回應遺失時發生；結果畫面少了破紀錄提示，紀錄本身正確。若要完全一致需另存第一次的回應。
- [請求本文可達數 MB（12 小時約 2 MB）] → Edge Function 可處理；Vercel 轉發的上限未實測（`supabase/README.md` 已記錄），以 1 小時（約 190 KB）的效能測試為準。
- [3 秒的效能目標以 verify 專案實測] → 整合測試量測 1 小時 3,600 點的回應時間，實測值寫進 PR 說明；這是雲端單次量測，不代表正式環境。
- [依賴未合併的 #29] → 分支從 `feat/29-kcal-effort-compute` 切出，PR 說明註明在 #91 之後合併。

## Open Questions

以下規格未明說，已依上面的決定實作，需要規格確認（不修改 `docs/specs/`）：

1. 未滿 10 分鐘的判斷是否扣掉暫停（決定：扣掉）。
2. 暫停重疊、超出範圍、超過 12 小時、閒置結束時間晚於最後一點用哪個錯誤代碼（決定：`invalid_request`）。
3. 重送時「回傳已建立的結果」是否包含第一次的破紀錄與徽章（決定：只保證 id、version、熱量相同，破紀錄與徽章為空陣列）。
4. #81 任務留言要求 12 小時上限放進 ParamSet（決定：用共用常數，見上）。
