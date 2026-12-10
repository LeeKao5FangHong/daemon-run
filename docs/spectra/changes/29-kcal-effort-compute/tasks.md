## 1. 型別、資料庫與參數版本

- [x] 1.1 擴充計算介面的型別：`SegmentStatus` 加入 `signal_lost`（`src/types/enums.ts`、`supabase/functions/api/services/activityReads.ts` 的區段型別），`Params` 新增選填 `signalLost: { gapSec, hAccM }`，`ComputeInput` 新增必填 `pauses: { from, to }[]`，所有既有呼叫端（`recomputeDay`、測試）先傳 `pauses: []`（設計「預留暫停時段與 signal_lost 區段」）。完成條件：`npm run typecheck` 通過，既有 `npm run test` 全數通過且暫時實作的數值不變。
- [ ] 1.2 新增 migration 與 seed：`segments.status` check constraint 接受 `signal_lost`；`create or replace` 的 `get_compute_context` 為每筆紀錄回傳目前快照的 `paramsVersion`（無快照為 null），頂層新增 `paramSets`（全部版本，取消隱藏、還原的紀錄也找得到自己的版本），`paramSet` 維持最新版本，權限仍只給 `service_role`；`supabase/seed.sql` 新增 ParamSet `2026-12-10.1`（內容同 `2026-12-03.1`，另加 `signalLost: { gapSec: 30, hAccM: 50 }`）。完成條件：`npm run test:db` 新增的整合測試確認 `get_compute_context` 的兩個新欄位，以及寫入 `signal_lost` 區段不被 check constraint 拒絕。
- [ ] 1.3 [after: 1.2] 熱量明細的儲存與回傳（設計「快照保存各速度區間的熱量明細」）：同一個 migration 在 `public.effort_snapshots` 新增 `kcal_breakdown jsonb not null default '[]'`，`create or replace` 的 `save_activity_results` 寫入 result 的 `kcalBreakdown`；`ComputationResult` 新增 `kcalBreakdown`（暫時實作先回傳空陣列）；`src/types/api/activities.ts` 的 `snapshotSchema` 新增 `kcalBreakdown`、`kcalByMet` 的描述改為「MET → 分鐘數」，`activityReads.ts` 讀出並回傳。完成條件：`npm run test:db` 的整合測試寫入一份帶兩列明細的結果後，`GET /api/v1/activities/{id}` 的 `snapshot.kcalBreakdown` 與寫入內容相同，且回應仍沒有努力值欄位。

## 2. 區段、熱量與努力值

- [x] 2.1 [after: 1.1] 實作 `buildSegments`，讓 Activities are split into 60-second segments with a status：依 ParamSet 切 60 秒計算區段，軌跡區段的距離與速度用時間內插，區段狀態依序判斷 signal_lost、over_speed、idle、counted（此任務先做後三種，異常與閒置採嚴格比較），手動紀錄以整筆平均速度切區段並套用同一套規則。完成條件：`compute.test.ts` 的 `AC-KCAL-05` 測試（40 分鐘跑步含 10 分鐘 80 km/h，只計 30 分鐘），以及 spec 範例表「limits are exclusive」五列（跑步 25.0 / 25.01、健走 1.5 / 1.49、手動跑步 30 km/h → over_speed 熱量 0）通過。
- [x] 2.2 [after: 2.1] 實作 `kcalCalculator`，讓 Calories use the MET of the speed band and the snapshot weight，並讓 Manual records without distance use the lowest speed band。完成條件：`compute.test.ts` 中 `AC-KCAL-01`（129 大卡）、`AC-KCAL-02`（240 大卡）、`AC-KCAL-03`（剛好 5.0 km/h 用 MET 4.3）、`AC-KCAL-04`（70 kg 健走 40 分鐘無距離 140 大卡）測試通過，並有 spec 範例表中八個速度區間的上下限邊界測試（NFR-KCAL-03）；`kcalByMet` 的分鐘數加總等於 counted 分鐘數。
- [x] 2.4 [after: 1.3, 2.3] 讓 Snapshots store a calorie breakdown per speed band：`computeActivity` 依速度區間產生 `kcalBreakdown`（依 `speedBands` 順序、只列有時間的區間、`signal_lost` 併入最低區間）。完成條件：`compute.test.ts` 的 `AC-KCAL-07` 測試（spec 範例：20 分鐘 4 km/h + 10 分鐘 5.5 km/h → 兩列 60.0、43.0，合計 103.0），另以含 over_speed 與多區間的軌跡驗證各列 `kcal` 加總與 `kcal` 差異不超過 1、`durationSec` 加總等於計入秒數（NFR-KCAL-02）。
- [x] 2.3 [after: 2.2] 實作 `effortCalculator` 與 `dailyCapCalculator`，讓 Effort is minutes times the intensity coefficient plus an ascent bonus，並讓 Daily effort above 150 counts half，依「熱量、努力值與每日軟上限的公式」組成新的 `computeActivity`、移除每分鐘 5 大卡的暫時實作；回傳前依「計算結果先四捨五入到資料庫欄位精度」處理。完成條件：`compute.test.ts` 中 `AC-EFF-01`（effortFinal 60）、`AC-EFF-02`（55 公尺 ascentBonus 5，另測 0 / 9 / 10 公尺）、`AC-EFF-03`（140 + 30 → 20）與 spec 軟上限範例表（NFR-EFF-03）通過；同一輸入計算兩次結果 `toEqual`（NFR-EFF-01）；原本的暫時實作測試改為驗證新公式。

## 3. 暫停與訊號中斷（#81 預留）

- [x] 3.1 [after: 2.3] 讓 Paused periods produce no segments：`computeActivity` 從計算時段扣掉 `pauses`，跨暫停的兩點不計距離。完成條件：`compute.test.ts` 的 `PENDING-80` 暫停測試（40 分鐘健走含 10 分鐘暫停 → 沒有區段與暫停重疊、計入 30 分鐘、暫停兩側的點之間距離為 0）通過。
- [x] 3.2 [after: 3.1] 讓 GPS signal gaps are computed at the lowest speed band：`source = 'web_gps'` 且 ParamSet 有 `signalLost` 時，排除 `hAccM` 大於門檻的點，把相鄰點間隔不小於 `gapSec` 的時段（含開頭與結尾）切成 `signal_lost` 區段，距離 0、以最低區間的 MET 與係數計熱量與努力值；沒有 `signalLost` 的舊版本與 GPX 不偵測。完成條件：`compute.test.ts` 的 `PENDING-80` 測試涵蓋 spec 範例表四列（29 秒、30 秒、hAccM 50、hAccM 51），另測同一軌跡改為 `gpx` 來源或用 `2026-12-03.1` 時沒有 `signal_lost` 區段。

## 4. 重算沿用原快照

- [x] 4.1 [after: 1.2] 讓 Recomputation keeps the snapshot's parameter version and weight（設計「重算沿用原快照的參數版本與體重」）：`DayActivity`、`StoredActivity` 新增 `paramsVersion`，`getComputeContext` 正規化 `paramSets`，`getActivity` 讀出目前快照的 `params_version`，`saveActivityChange` 把它帶進 `after`，`recomputeDay` 依 `paramsVersion` 選版本、沒有快照才用最新版本，找不到版本時丟錯。完成條件：`recompute.test.ts` 的 `AC-KCAL-06`（快照 60 kg、個人資料 65 kg → 重算仍用 60 kg）、`AC-KCAL-08`（第 1 版的跑步改健走 → 新快照仍為第 1 版；之後新增的紀錄為第 2 版）以及「找不到版本丟錯」測試通過。
- [x] 4.2 [after: 2.3, 4.1] 用真正的 `computeActivity` 驗證同日重算的數值與效能。完成條件：`recompute.test.ts` 的 `AC-EFF-04`（刪除較早一筆 → 第二筆 effortFinal 以 `dailyEffortBefore` 0 重算，reason 為 recompute）與 `AC-EFF-06`（取消隱藏較早一筆 → 第二筆以較早一筆的 effortFinal 為 `dailyEffortBefore` 重算，reason 為 recompute）通過；以 6 筆 1 小時（每秒一點）軌跡重算一天，耗時不超過 1 秒（NFR-EFF-02，實測值寫進 PR 說明）。

## 5. 收尾檢查

- [ ] 5.1 [after: 3.2, 4.2, 2.4] 確認前台不回傳努力值且區段新狀態可讀：既有 `supabase/tests/rls.test.ts` 的 `AC-EFF-05` 與 API 測試仍通過，紀錄詳情 API 回傳 `signal_lost` 區段時 Zod 回應 schema 不報錯。完成條件：`npm run test` 與 `npm run test:db` 全數通過。
- [x] 5.2 [after: 5.1] NFR-COM 檢查項：NFR-COM-12（計算結果可重現）由 2.3、4.2 的測試涵蓋；時區與單位——計算內部只用公尺、秒、m/s 與 epoch 毫秒（UTC），km/h 只在查表比較時換算；本 change 沒有前端畫面，無障礙、載入與錯誤提示不適用，在 PR 說明註明。完成條件：PR 說明列出上述三項的檢查結果，且 `npm run lint`、`npm run format:check`、`npm run typecheck` 通過。
- [x] 5.3 [after: 5.1] 處理待補 AC 編號：查 #80 規格 PR（分支 `docs/80-live-recording-spec`）是否已合併到 `dev`。已合併時執行 `/spectra-ingest 29-kcal-effort-compute`，把 spec 與測試名稱中 `PENDING-80` 改為正式 AC 編號，門檻與規格不同時以規格為準；未合併時在 PR 說明列出待補項目。完成條件：`spectra validate 29-kcal-effort-compute` 通過，且 spec 與測試名稱沒有殘留 `PENDING-80`，或 PR 說明已列出待補項目。
- [ ] 5.4 [after: 5.1] 上線後對開發環境全量重算一次：新增 `supabase/scripts/recompute-all.ts`，逐日以 `getComputeContext` → `recomputeDay`（當日全部重算、reason `recompute`、沿用原快照的參數版本與體重）→ `saveActivityResults` 寫入，版本衝突時跳過該日並在結尾列出。先以 `recompute-all` 的單元測試（用假的 store）驗證只呼叫一次每個日期、跳過衝突日期；部署後向使用者確認目標為共用開發專案再執行一次。完成條件：腳本輸出的重算天數與紀錄數寫進 PR 說明；抽查任一既有紀錄的目前快照 `kcalBreakdown` 不為空、熱量與新公式一致。
