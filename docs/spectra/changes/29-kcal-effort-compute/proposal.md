## Why

**涵蓋的規格**

- `docs/specs/02-activity/calories.md`：FR-KCAL-01..06、FR-KCAL-07（只含後端保存與回傳明細資料，畫面屬 #34）、NFR-KCAL-01..03、AC-KCAL-01..08
- `docs/specs/02-activity/effort.md`：FR-EFF-01..05、NFR-EFF-01..03、AC-EFF-01..06
- `docs/specs/02-activity/recording.md`：FR-REC-05（異常區段不計熱量與努力值）
- `docs/specs/02-activity/README.md`：Segment、EffortSnapshot 資料模型與「參數」表
- `docs/specs/shared/nfr-common.md`：NFR-COM-12（計算結果可重現）
- GitHub issue #80「決定（2026-12-10）」第 5、6 項（暫停、`signal_lost`）：對應的 FR-REC-11 補充與新 AC 編號在 #80 的規格 PR 合併後才生效，見 design.md「待補 AC 編號」

所有熱量數字（列表、詳情、趨勢、每日彙總、徽章）都來自 `supabase/functions/_shared/compute.ts`，但它目前是 #21 留下的暫時實作：每分鐘 5 大卡、努力值一律 0。另外 `recompute.ts` 重算時一律用最新的參數版本，違反 FR-KCAL-06 與 AC-KCAL-08。MVP（12/14）要上線，#81（GPS 上傳）也需要計算模組處理多段暫停與 GPS 訊號中斷，所以現在要換成真正的公式。

## What Changes

- 以 ParamSet（`supabase/seed.sql` 的 `internal.param_sets`）實作 `computeActivity`：每 60 秒切一個計算區段，判斷 `counted / idle / over_speed`；依活動類型與區段平均速度查 MET 與強度係數（含下限、不含上限）；熱量 = MET × 體重 × 小時數；努力值 = 分鐘 × 強度係數，加上每 10 公尺爬升 +1（無條件捨去）；依 `dailyEffortBefore` 套用每日軟上限（超過 150 的部分減半）。
- 手動紀錄：有距離時用「距離 ÷ 時長」的平均速度；沒有距離時用該活動最低速度區間（FR-KCAL-04）。
- 重算沿用原快照的參數版本與體重：`get_compute_context` 回傳每筆紀錄目前快照的 `paramsVersion`，以及這些版本的 ParamSet；`recomputeDay` 對已有快照的紀錄用原版本，沒有快照的新紀錄才用最新版本（FR-KCAL-05、06，AC-KCAL-06、08）。
- 計算介面預留給 #81：`ComputeInput` 新增暫停時段 `pauses`；區段狀態新增 `signal_lost`（連續 30 秒以上沒有定位點，或水平精度差於 50 公尺），中斷段不計距離，熱量與努力值以最低速度區間計算；兩個門檻放進新的 ParamSet 版本。
- 資料庫：`segments.status` 的檢查條件與 `SegmentStatus` 列舉加入 `signal_lost`；新增一版 ParamSet（舊版保留，舊快照仍可重現）。
- 熱量明細：EffortSnapshot 新增 `kcalBreakdown`，每個速度區間一列（`minKmh`、`maxKmh`、`met`、`durationSec`、`kcal`），由 `save_activity_results` 寫入並在紀錄詳情 API 的 `snapshot` 回傳，供 #83 與 #34 的熱量明細使用（FR-KCAL-07、AC-KCAL-07、NFR-KCAL-02）。
- 上線後對共用開發環境的所有紀錄全量重算一次，取代暫時實作留下的數值。
- 測試：AC-KCAL-01..06、08，AC-EFF-01..04、06 的數值，以及每個速度區間、異常與閒置門檻、爬升加成、軟上限跨越 150 的邊界（NFR-KCAL-03、NFR-EFF-03、NFR-COM-12）。AC-EFF-05（前台 API 不回傳努力值）沿用 #21 既有的測試並確認仍通過。

## Non-Goals (optional)

見 design.md「Goals / Non-Goals」。

## Capabilities

### New Capabilities

- `activity-computation`：一筆紀錄的計算區段、熱量、努力值、每日軟上限，以及重算時沿用原快照參數版本與體重的規則。

### Modified Capabilities

（無）

重算的觸發條件與寫入（AC-EFF-04、DailySummary 更新）已記載在既有的 API 端點與資料表規格中，行為不變；本次只改計算結果的數值與參數版本的選擇。

## Impact

**跨模組影響**

- 會員：無（只讀取個人資料的體重）
- 運動紀錄：熱量與努力值的數值改為依公式計算；新紀錄的結果畫面熱量改變
- 紀錄查閱：DailySummary、列表、詳情、趨勢的熱量隨之改變；紀錄詳情 API 的 `snapshot` 新增 `kcalBreakdown`（向下相容的新增欄位），畫面由 #34、串接由 #83 處理
- 紀錄編修：重算改用原快照的參數版本（#36 的流程不變）
- 通知：無
- 徽章：無直接改動；`evaluateBadges` 仍為暫時實作（#38）

**受影響的程式與資料**

- supabase/functions/_shared/compute.ts、supabase/functions/_shared/compute.test.ts
- supabase/functions/_shared/recompute.ts、supabase/functions/_shared/recompute.test.ts
- supabase/functions/_shared/activityStore.ts（`ComputeContext`、`DayActivity` 型別）
- src/types/enums.ts（`segmentStatusSchema`）
- supabase/seed.sql（新 ParamSet 版本）
- 新 migration：`get_compute_context` 回傳快照參數版本、`segments.status` 檢查條件、`effort_snapshots.kcal_breakdown` 欄位與 `save_activity_results` 寫入該欄位
- src/types/api/activities.ts、supabase/functions/api/services/activityReads.ts（詳情回傳 `kcalBreakdown`）
- 一次性全量重算腳本 supabase/scripts/recomputeAll.ts 與 supabase/scripts/runRecomputeAll.ts（只在共用開發環境執行一次）

**已確認的決定**（2026-12-11，使用者同意；細節見 design.md）

1. 嚴格比較：區段平均速度超過上限才算 `over_speed`、低於 1.5 km/h 才算 `idle`，剛好等於都不算。
2. `signal_lost` 只判斷 `source = 'web_gps'`；匯入的 GPX 結果不變。
3. calories.md 的「AC-KCAL-06 待確認」註記，與 Segment「非 counted 係數為 0」和 `signal_lost` 以最低區間計努力值的衝突，由 #80 的規格 PR 處理；本 change 不改 `docs/specs/`。
4. 手動紀錄照同一套區段規則：平均速度超過上限即 `over_speed`、熱量 0；表單的速度提醒屬於 #31。
5. 實作完成後對共用開發環境跑一次全量重算。
