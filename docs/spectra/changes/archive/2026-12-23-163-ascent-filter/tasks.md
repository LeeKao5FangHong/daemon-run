## 1. 共用高度累計函式

- [x] 1.1 新增 `supabase/functions/_shared/elevation.ts` 的共用高度累計函式 createElevationAccumulator，依 design「Implementation Contract」的參考高度門檻而非抹平規則累計爬升與下降（`add`、`reset`、`ascentM`、`descentM`），滿足 Requirement「Cumulative ascent and descent ignore altitude changes below the ascent threshold」。驗證：`supabase/functions/_shared/elevation.test.ts` 的 `AC-REC-29 高度在 100–108 m 抖動時爬升與下降為 0`、`AC-REC-30 每點上升 1 m 從 100 到 160 m 時爬升 60`，以及門檻 0 等於逐點加總、`reset()` 後不計跨越的高度差、null 高度之後重新起算（門檻 0 時與舊實作相同）三個測試通過（AC-REC-29、AC-REC-30）

## 2. ParamSet

- [x] 2.1 ParamSet 新增 ascentStepM 版本 2026-12-19.1：新增 migration `supabase/migrations/20261219020000_add_ascent_step_param.sql`，以 `2026-12-10.1` 的 params 加上 `"ascentStepM": 10, "gpxAscentStepM": 2` 寫入新版本；`supabase/seed.sql` 寫入同一筆；`Params` 型別加上選填 `ascentStepM`、`gpxAscentStepM`；`supabase/tests/helpers/params.ts` 新增 `PARAMS_2026_12_19` 並設為 `LATEST_PARAMS`。驗證：`npm run typecheck` 通過；本機 Supabase（Docker）可用時，`npx supabase db reset` 後 `select params->'ascentStepM' from internal.param_sets order by created_at desc limit 1` 回傳 10，不可用時在 PR 註明 migration 未在本機套用

## 3. 後端改用共用函式

- [x] 3.1 [after: 1.1, 2.1] GPS 上傳摘要 `summarizeGpsTrack` 改用 createElevationAccumulator，門檻取 `params.ascentStepM ?? 0`，跨暫停或間隔達 `signalLost.gapSec` 時 `reset()`。驗證：`supabase/functions/_shared/gpsUpload.test.ts` 新增 `AC-REC-29 平地抖動的上傳軌跡爬升與下降為 0`、`AC-REC-30 持續上坡的上傳軌跡爬升 60` 通過；既有「counts ascent and descent inside the recording only, skipping pauses」先以新門檻執行，若預期值改變則改用每段高度變化都超過 10 m 的資料，仍驗證暫停中的高度變化不計入（AC-REC-29、AC-REC-30）。實際做法：既有測試改用沒有門檻的 `PARAMS_2026_12_10` 執行，另新增「10 m 門檻下暫停中的高度變化不計入爬升與下降」；封存前補上「精度差的點不參與爬升」與「訊號中斷後爬升重新起算」兩個測試
- [x] 3.2 [after: 1.1, 2.1] GPX 匯入另用 2 m 門檻：GPX 匯入摘要 `summarizeTrack` 新增第三個參數 `ascentStepM` 並改用 createElevationAccumulator；`supabase/functions/api/services/activityWrites.ts` 的 GPX 匯入傳入 `paramSet.params.gpxAscentStepM ?? 0`。驗證：`supabase/functions/_shared/gpx.test.ts` 以 2 m 門檻的 `AC-REC-31 高度在 100–101 m 跳動的 GPX 爬升與下降為 0`、`AC-REC-32 高度依序 100、103、100、103、100 m 的 GPX 爬升 6、下降 6` 通過；既有「takes the start time and duration from the file」傳入門檻 0，`ascentM` 仍為 135（AC-REC-31、AC-REC-32）
- [x] 3.3 [after: 1.1, 2.1] 區段累計與整筆摘要用相同的重設條件：`compute.ts` 的 `cumulativeTrack` 改由 createElevationAccumulator 產生累計爬升序列，跨暫停或間隔達 `signalLost.gapSec` 時 `reset()`，門檻 GPX 來源取 `params.gpxAscentStepM ?? 0`、其他來源取 `params.ascentStepM ?? 0`。驗證：`supabase/functions/_shared/compute.test.ts` 新增測試，一筆含暫停與高度抖動的 GPS 軌跡，各區段 `ascentM` 加總與 `summarizeGpsTrack` 的 `ascentM` 相差不超過 0.1 m；一筆 3 m 起伏的 GPX 軌跡，各區段 `ascentM` 加總大於 0 且與 `summarizeTrack`（2 m 門檻）相差不超過 0.1 m；既有 compute 測試全部通過

## 4. 前端紀錄中畫面

- [x] 4.1 前端紀錄中門檻改為 10 m：`src/features/record/liveTrack.ts` 的 `ASCENT_STEP_M` 改為 10，`startNewLeg` 把 `altRef` 設回 `null`，紀錄中畫面的爬升套用與後端相同的門檻（FR-REC-08、FR-REC-25）。驗證：`src/features/record/liveTrack.test.ts` 把「爬升以 3 公尺門檻累加上升高度」改為 10 m 門檻的資料，新增 `AC-REC-29 紀錄中高度在 100–108 m 抖動時爬升為 0` 與暫停後重新起算參考高度的測試；`AC-REC-15 裝置沒有提供高度時爬升為 null` 維持通過（AC-REC-15、AC-REC-29）

## 5. 驗證與記錄

- [x] 5.1 [after: 3.1, 3.2, 3.3, 4.1] 用 issue #163 的原始軌跡（向 issue 作者取得，不提交進 repo）以 `summarizeGpsTrack` 試算，PR 說明記錄修正前 365 m 與修正後的 `ascentM`、`descentM`。驗證：PR 說明有這兩組數值；取不到軌跡時在 PR 註明未試算的原因
- [x] 5.2 [after: 3.1, 3.2, 3.3, 4.1] 完整檢查：`npm run lint`、`npm run format:check`、`npm run typecheck`、`npm test` 全部通過。本次不涉及 NFR-COM 的無障礙、載入與錯誤提示、時區與單位：爬升顯示格式與單位換算沒有變動，以 `src/features/history/components/DetailStats.tsx` 不在 diff 中確認
