## Context

- `supabase/functions/_shared/compute.ts` 由 #21（`21-supabase-schema`）建立，型別 `ComputeInput`、`ParamSet`、`DayContext`、`ComputationResult` 已定好，`computeActivity` 是暫時實作：整筆當成一個 counted 區段、每分鐘 5 大卡、努力值 0。
- `supabase/functions/_shared/recompute.ts` 的 `recomputeDay` 依開始時間逐筆計算並累計 `dailyEffortBefore`；體重已沿用 `DayActivity.weightKgUsed`（目前快照的體重），但參數一律用 `ComputeContext.paramSet`，也就是 `get_compute_context` 查到的最新版本。
- `get_compute_context`（migration `20261203100000_create_compute_functions.sql`）回傳最新 ParamSet、個人資料體重、當日計入的紀錄（含目前快照的 `weightKgUsed`、`effortFinal`），沒有回傳快照的 `params_version`。
- ParamSet 初版 `2026-12-03.1` 在 `supabase/seed.sql`，`speedBands` 每個區間同時帶 `met` 與 `coef`，含下限不含上限，`maxKmh: null` 表示沒有上限。
- 區段狀態目前只有 `counted / idle / over_speed`：`src/types/enums.ts` 的 `segmentStatusSchema`、`segments.status` 的 check constraint（migration `20261203024715_create_snapshots_and_effort.sql`）、`supabase/functions/api/services/activityReads.ts` 的區段型別都寫死這三個值。
- 寫入（`save_activity_results`）、DailySummary 更新、各種觸發重算的流程由 #21 / #36 完成，本次不改。
- #80「決定（2026-12-10）」第 5 項：一筆可暫停多次，上傳 `pauses: [{ from, to }]`，暫停期間沒有定位點，暫停前最後一點與繼續後第一點之間不計距離。第 6 項：後端從軌跡判斷 `signal_lost`（連續 30 秒以上沒有定位點，或水平精度差於 50 公尺），中斷段不計距離，熱量與努力值以最低速度區間計算，兩個門檻放進 ParamSet。

## Goals / Non-Goals

**Goals:**

- `computeActivity` 依 ParamSet 算出區段、熱量、努力值與每日軟上限，數值符合 AC-KCAL-01..05、AC-EFF-01..03。
- 重算時每筆紀錄沿用自己目前快照的參數版本與體重（AC-KCAL-06、AC-KCAL-08）。
- 計算介面接受暫停時段，並能產生 `signal_lost` 區段，讓 #81 只需傳入資料、不改計算模組。
- 同一份輸入與參數版本，結果完全一致（NFR-EFF-01、NFR-COM-12）；重算一天不超過 1 秒（NFR-EFF-02）。
- 快照保存各速度區間的熱量明細，紀錄詳情 API 回傳，讓 #83、#34 不必自行推算（FR-KCAL-07、NFR-KCAL-02）。
- 共用開發環境的既有紀錄全量重算一次，不再留有暫時實作的數值。

**Non-Goals:**

- 詳情頁的熱量明細畫面與 `signal_lost` 區段的灰色顯示（#34），以及前端把 `kcalBreakdown` 轉成畫面欄位（#83）；本 change 只提供資料。
- 手動輸入表單的速度提醒（#31）。
- 修改 `docs/specs/`：AC-KCAL-06「待確認」註記與 Segment「非 counted 係數為 0」的說明由 #80 的規格 PR 處理。
- 當週努力值與過去四週平均（FR-EFF-06，規格標為「後續」）。
- 參數改版後批次重算舊紀錄的常態機制（`shared/open-questions.md` 跨模組待討論）；本次的全量重算是一次性的開發資料修正，沿用各快照原本的版本，不是改版重算。
- 匯入檔案自帶熱量的採用方式、MET 依爬坡調整（`02-activity/README.md`「待討論」）。
- 暫停時段的儲存、上傳端點與閒置自動結束的驗證（#81）；本次只在計算介面接受 `pauses`，重算時先傳空陣列。
- 徽章規則（`evaluateBadges`，#38）。

## Decisions

### 依 ParamSet 切 60 秒計算區段

先算出「計算時段」= `[startedAt, endedAt]` 扣掉 `pauses`。有 `signal_lost` 偵測時，再把計算時段分成「有訊號」與「訊號中斷」的子時段。每個子時段各自從起點每 `segmentSec`（60 秒）切一段，最後一段不足 60 秒時照實際長度。區段的 `idx` 依時間從 0 連續編號。

這樣暫停與中斷的邊界剛好落在區段邊界上，熱量與努力值以秒為單位精確累計，不用處理「一段裡一半中斷」的比例問題。

替代方案：固定從 `startedAt` 每 60 秒切，區段內部再依比例拆。捨棄原因：同一區段混合兩種狀態，`Segment.status` 只能有一個值，詳情頁也無法正確標示。

### 軌跡區段的距離與速度用時間內插

把軌跡相鄰兩點的距離（`haversineM`，與 `gpx.ts` 相同）視為在兩點時間之間均勻發生，得到「累計距離對時間」的折線；區段距離 = 終點累計距離 − 起點累計距離，平均速度 = 區段距離 ÷ `durationSec`。跨越暫停（前一點在暫停前、後一點在暫停後）或跨越 `signal_lost` 子時段的兩點之間不計距離。區段 `ascentM` 用同樣方式累計正的高度差（沒有高度時為 0），只供詳情顯示；爬升加成用紀錄的 `ascentM`。

替代方案：把整段距離算給後一點所在的區段。捨棄原因：GPX 取樣間隔不固定時，區段速度會跳動，邊界附近的 MET 判斷不穩定。

### 區段狀態依序判斷 signal_lost、over_speed、idle、counted

1. 落在訊號中斷子時段 → `signal_lost`：距離 0、平均速度 0，熱量與努力值以該活動最低速度區間的 MET 與係數計算。
2. 平均速度（km/h）超過 `overSpeedKmh[type]` → `over_speed`：熱量與努力值為 0（FR-REC-05、FR-KCAL-03）。
3. 平均速度低於 `idleSpeedKmh` → `idle`：熱量與努力值為 0（FR-KCAL-03）。
4. 其餘 → `counted`：依 `speedBands[type]` 找 `minKmh <= 速度 < maxKmh`（`maxKmh` 為 null 時沒有上限）的區間（FR-KCAL-02）。

比較一律用 km/h（`avgSpeedMps × 3.6`），查區間前只四捨五入到小數 6 位以消除浮點誤差（例如剛好 5.0 km/h 算成 4.999999999），所以剛好 5.0 km/h 會落在「5 以上」。異常與閒置採嚴格比較（2026-12-11 確認）：「超過上限」用 `>`、「低於門檻」用 `<`，剛好等於上限（例如跑步 25 km/h）或門檻（1.5 km/h）的區段都算 counted。

### 手動紀錄以整筆平均速度切區段

沒有軌跡時，計算時段為 `[startedAt, startedAt + movingSec × 1000]`，照上面的方式切 60 秒區段。

- 有距離：每段平均速度 = `distanceM ÷ movingSec`，區段距離依時長比例分配；狀態依上一項判斷。
- 沒有距離（`distanceM` 為 null）：每段狀態為 `counted`，用該活動最低速度區間（`speedBands[type][0]`）的 MET 與係數，`avgSpeedMps` 記 0（FR-KCAL-04）。

這讓手動與軌跡紀錄共用同一組區段邏輯，詳情頁的區段與明細格式一致。手動紀錄同樣套用異常與閒置規則（2026-12-11 確認）：例如手動跑步 30 分鐘 15 km（30 km/h）全部為 `over_speed`，熱量 0；表單是否提醒速度屬於 #31。

### 熱量、努力值與每日軟上限的公式

- 區段熱量 = MET × `weightKg` × `durationSec ÷ 3600`；區段努力值 = `durationSec ÷ 60 × coef`（FR-KCAL-01、FR-EFF-01）。非計入的區段 `coef` 為 0；`signal_lost` 的 `coef` 為最低區間的係數。
- `kcalByMet`：MET（字串，例如 `"4.3"`）→ 分鐘數；`intensityMinutes`：係數（字串）→ 分鐘數。只收 counted 與 `signal_lost` 區段。
- `ascentBonus` = `floor((ascentM ?? 0) ÷ perAscentM) × effort`（FR-EFF-02）。
- `effortRaw` = `effortFromSegments + ascentBonus`。
- 每日軟上限（FR-EFF-03）：`room = max(0, threshold − dailyEffortBefore)`，`below = min(effortRaw, room)`，`effortFinal = below + (effortRaw − below) × overflowFactor`。

### 計算結果先四捨五入到資料庫欄位精度

`computeActivity` 回傳前把數值四捨五入到資料庫欄位的精度：`kcal` 1 位小數（`numeric(8,1)`），努力值欄位 2 位（`numeric(8,2)`），區段距離與爬升 1 位、平均速度 3 位，`kcalByMet`、`intensityMinutes` 的分鐘數 2 位。加總用未四捨五入的區段值，最後才四捨五入。計算用精確毫秒；區段與明細的 `durationSec` 回傳時四捨五入為整數（`segments.duration_sec` 是 integer 欄位，暫停時間可能產生小數秒）。

原因：`recomputeDay` 對較早的紀錄讀資料庫裡的 `effortFinal`，對重算的紀錄用記憶體裡的值；兩者精度一致，同一天不論從哪一筆開始重算，`dailyEffortBefore` 都相同（NFR-EFF-01）。

### 重算沿用原快照的參數版本與體重

- 新 migration 以 `create or replace` 更新 `get_compute_context`：每筆紀錄加上 `paramsVersion`（目前快照的 `params_version`，沒有快照時為 null）；頂層加上 `paramSets`，內容是全部版本（`version → params`）；取消隱藏或還原的那筆在查詢當下不屬於當日計入的紀錄，若只取當日引用的版本會找不到它自己的版本。`paramSet` 欄位保留，仍為最新版本。
- `DayActivity` 與 `StoredActivity` 新增 `paramsVersion: string | null`；`getActivity` 一併讀出目前快照的 `params_version`；`saveActivityChange` 把它帶進 `after`，與既有的 `weightKgUsed` 相同做法。
- `recomputeDay` 對每筆紀錄：`paramsVersion` 有值就用 `paramSets[paramsVersion]`，沒有就用最新 `paramSet`；體重維持 `weightKgUsed ?? weightKg`。找不到該版本時丟錯，不默默改用最新版本。

替代方案：`recomputeDay` 逐筆呼叫資料庫查版本。捨棄原因：一天多筆會多次往返，`get_compute_context` 一次帶回即可符合 NFR-EFF-02。

### 預留暫停時段與 signal_lost 區段

- `ComputeInput` 新增 `pauses: { from: number; to: number }[]`（epoch 毫秒；沒有暫停為空陣列）。`computeActivity` 假設呼叫端已驗證不重疊且在紀錄範圍內（驗證屬 #81 的上傳端點），只做排序與裁切到 `[startedAt, endedAt]`。
- `Params` 新增選填的 `signalLost?: { gapSec: number; hAccM: number }`。沒有這個鍵的舊版本不偵測中斷，舊快照重算結果不變。
- 偵測只套用在 `source = 'web_gps'` 的軌跡（2026-12-11 確認；匯入的 GPX 結果不變）：先排除 `hAccM > hAccM 門檻` 的點，再把剩下相鄰兩點時間差 `>= gapSec × 1000` 的區間（不含落在暫停內的部分）、以及計算時段開頭到第一點、最後一點到結尾 `>= gapSec` 的區間，標為訊號中斷子時段。
- `SegmentStatus` 加入 `signal_lost`：`src/types/enums.ts`、`segments.status` check constraint（新 migration）、`activityReads.ts` 的區段型別一起改。API 回應的 `status` 多一個值，屬於向下相容的擴充。
- seed 新增 ParamSet `2026-12-10.1`：內容與 `2026-12-03.1` 相同，另加 `"signalLost": { "gapSec": 30, "hAccM": 50 }`。舊版保留。
- `DayActivity` 先不帶 `pauses`；`recomputeDay` 呼叫 `computeActivity` 時傳 `pauses: []`。#81 新增暫停的儲存後，再由 `get_compute_context` 帶出。

### 快照保存各速度區間的熱量明細

`ComputationResult` 與 EffortSnapshot 新增 `kcalBreakdown: KcalBreakdownRow[]`，每列：

| 欄位 | 型別 | 說明 |
| ---- | ---- | ---- |
| minKmh | number | 速度區間下限（含） |
| maxKmh | number \| null | 速度區間上限（不含）；null 表示沒有上限 |
| met | number | 該區間的 MET |
| durationSec | number | 落在該區間的秒數（整數加總後不四捨五入） |
| kcal | number | 該區間的熱量，1 位小數 |

- 依 `speedBands[type]` 的順序排列，只列出 `durationSec > 0` 的區間；`signal_lost` 區段計入最低區間那一列（它就是以最低區間計算）。
- 各列 `kcal` 為區間內區段熱量加總後四捨五入到 1 位；`kcal` 合計仍由未四捨五入的區段值加總。兩者差異遠小於 1 大卡（NFR-KCAL-02、AC-KCAL-07）。
- 時長用秒而不是分鐘：資料規範要求欄位帶單位並用基本單位，#83 的 `KcalBreakdownRow` 也需要 `durationSec`。
- 儲存：新 migration 在 `public.effort_snapshots` 新增 `kcal_breakdown jsonb not null default '[]'`（陣列檢查），`save_activity_results` 以 `create or replace` 一併寫入；它不是努力值，放在 public 表，RLS 照舊只給本人讀。
- 回傳：`src/types/api/activities.ts` 的 `snapshotSchema` 新增 `kcalBreakdown`，`activityReads.ts` 讀出該欄位；屬於 `/api/v1` 的向下相容擴充。同時把 `kcalByMet` 的 describe 改為規格的「MET → 分鐘數」（目前誤寫為熱量小計）。
- 舊快照的欄位為空陣列，由「上線後對開發環境全量重算一次」補齊。

替代方案：前端從 `kcalByMet` 與 ParamSet 反推。捨棄原因：前端拿不到 ParamSet，而且同一個 MET 可能對應不同版本的區間範圍，無法重現。

### 上線後對開發環境全量重算一次

新增一次性腳本，拆成 `supabase/scripts/recomputeAll.ts`（逐日重算的邏輯，讀寫由傳入的 store 負責，有單元測試）與 `supabase/scripts/runRecomputeAll.ts`（入口，以 `node supabase/scripts/runRecomputeAll.ts --env <檔案> --confirm <project-ref>` 執行；`--confirm` 與 env 的 `SUPABASE_URL` 專案不符時不連資料庫就結束）。檔名依命名規範用 camelCase。腳本列出所有有紀錄的（userId, localDate），逐日呼叫 `getComputeContext` → `recomputeDay`（`fromStartedAt` 為當日最早，全部重算、reason 為 `recompute`）→ `saveActivityResults`（帶 `refreshDates`）。每筆沿用原快照的參數版本與體重，所以只會把暫時實作的數值換成新公式的結果，並補上 `kcalBreakdown`。

- 只處理未隱藏、未刪除的紀錄，與 `get_compute_context` 的範圍相同；隱藏的紀錄取消隱藏時本來就會重算。
- 只在共用開發環境執行一次，執行前向使用者確認目標專案；遇到版本衝突（有人同時編修）時跳過該日並在結尾列出，可重跑。
- 腳本可重複執行：每次只是多一份 reason 為 `recompute` 的快照，結果相同。

替代方案：寫成 migration。捨棄原因：重算需要 TypeScript 計算模組，SQL 無法執行；放進 migration 也會在每個新環境重跑。

### 暫停與訊號中斷的 AC 編號

暫停與 `signal_lost` 的需求原本依 #80 決定留言撰寫，Scenario 暫以 `PENDING-80` 開頭。#80 的規格 PR（#88）合併後改為正式編號：暫停為 FR-REC-17／AC-REC-19，訊號中斷為 FR-REC-18／AC-REC-21、AC-REC-22，熱量與努力值為 FR-KCAL-08／AC-KCAL-09、FR-EFF-07／AC-EFF-07。門檻值與規格相同（30 秒、50 公尺）。AC-REC-20（暫停時段重疊或超出範圍時拒絕）屬於上傳驗證，由 #81 處理。

### 最新 ParamSet 依版本號選取

`get_compute_context` 的 `paramSet` 取 `version` 最大的一列，不看 `created_at`。版本格式是「日期.序號」（例如 `2026-12-10.1`），字串排序就是時間順序；`db reset` 時 migration 先寫入新版本、`seed.sql` 之後才寫入舊版本，依 `created_at` 會把舊版當成最新版。`paramSets` 回傳全部版本：取消隱藏或還原的那筆在查詢當下仍是隱藏或已刪除，不在當日計入清單裡，只取當日引用的版本會找不到它自己快照的版本。

## Implementation Contract

**行為**

- 新增或編修紀錄後，快照的 `kcal`、`kcalByMet`、`kcalBreakdown`、`intensityMinutes`、區段與努力值欄位依上述公式計算，取代每分鐘 5 大卡的暫時值。
- `GET /api/v1/activities/{id}` 的 `snapshot` 多一個 `kcalBreakdown` 陣列；各列 `kcal` 加總與 `snapshot.kcal` 差異不超過 1 大卡。
- 全量重算後，共用開發環境每筆未隱藏、未刪除紀錄的目前快照都是新公式的結果，`kcalBreakdown` 不為空。
- 編修、隱藏、取消隱藏、刪除、還原觸發重算時，每筆紀錄的新快照 `paramsVersion` 與 `weightKgUsed` 與它重算前的快照相同；第一次計算的紀錄用最新版本與個人資料體重。
- 前台 API 回應仍不含任何努力值欄位（FR-EFF-05，既有測試 `supabase/tests/rls.test.ts` 的 AC-EFF-05 與 API 測試需繼續通過）。

**介面**

- `computeActivity(input: ComputeInput, paramSet: ParamSet, dayContext: DayContext): ComputationResult`，名稱與回傳型別不變；`ComputeInput` 新增必填 `pauses`；`Params` 新增選填 `signalLost`；`SegmentStatus` 新增 `signal_lost`。
- 後端模組名稱對應規格元件表：`kcalCalculator`、`effortCalculator`、`dailyCapCalculator` 以 `compute.ts` 內的具名函式實作並匯出（方便單元測試），`computeActivity` 組合它們；`recomputeDay` 名稱不變。另有內部函式 `buildSegments`（切區段與判斷狀態），規格元件表沒有，因為它是三個計算器共用的前置步驟。
- `get_compute_context` 回傳 `{ paramSet, paramSets, weightKg, timezone, activities: [{ ...既有欄位, paramsVersion }] }`。
- `ComputationResult.kcalBreakdown: { minKmh: number; maxKmh: number | null; met: number; durationSec: number; kcal: number }[]`；`save_activity_results` 的 result 物件多一個 `kcalBreakdown` 鍵。
- `node supabase/scripts/runRecomputeAll.ts --env <檔案> --confirm <project-ref>`：結尾印出重算的天數、紀錄數與跳過的日期。

**錯誤**

- `speedBands[type]` 為空、或重算時找不到快照引用的參數版本：丟出 `Error`，由端點回傳既有的伺服器錯誤，不寫入任何結果。

**驗收**

- `supabase/functions/_shared/compute.test.ts`：AC-KCAL-01..05、AC-EFF-01..03 的數值，每個速度區間的上下限邊界（NFR-KCAL-03），異常與閒置門檻，爬升加成 0 / 9 / 10 / 55 公尺，軟上限跨越 150（NFR-EFF-03），暫停與 `signal_lost`（PENDING-80），同輸入兩次結果相同（NFR-EFF-01）。
- `supabase/functions/_shared/recompute.test.ts`：AC-KCAL-06、AC-KCAL-08、AC-EFF-04、AC-EFF-06 的重算數值與版本。
- 資料庫整合測試（`npm run test:db`）：`get_compute_context` 回傳 `paramsVersion` 與 `paramSets`；`segments.status` 接受 `signal_lost`；`save_activity_results` 寫入的 `kcal_breakdown` 可由詳情 API 讀回。
- `compute.test.ts` 的 `AC-KCAL-07` 測試：明細各列 `kcal` 加總與 `kcal` 差異不超過 1，`durationSec` 加總等於計入秒數。
- `npm run test`、`npm run lint`、`npm run format:check`、`npm run typecheck` 通過。

**範圍**

- 在範圍內：`compute.ts`、`recompute.ts`、`activityStore.ts`、`changeActivity.ts`、`activityReads.ts`、`src/types/enums.ts`、`src/types/api/activities.ts` 的 `snapshotSchema`、`supabase/seed.sql`、新 migration（含 `save_activity_results` 寫入 `kcal_breakdown`）、全量重算腳本與對應測試。
- 不在範圍內：前端畫面與 `api.http.ts` 的欄位轉換、API 路由與請求格式、暫停的儲存、`evaluateBadges`、`docs/specs/` 的修改。

## Risks / Trade-offs

- [暫時實作算出的開發資料數值與新公式不同，且快照版本仍是 `2026-12-03.1`] → 以「上線後對開發環境全量重算一次」修正；`2026-12-03.1` 的 MET 與係數和新版相同，沿用舊版本不影響數值。
- [全量重算時有人同時編修] → `save_activity_results` 的版本檢查會拒絕該日寫入，腳本跳過並列出，重跑即可。
- [共用開發環境的 ParamSet 來自 seed，不會因為 migration 自動新增 `2026-12-10.1`] → 部署步驟中寫明要在開發環境執行 seed 的 ParamSet 段落；`get_compute_context` 只回傳已存在的版本，缺新版時新紀錄仍用 `2026-12-03.1`，計算結果相同，只是沒有 `signal_lost` 偵測。
- [`signal_lost` 門檻與規則以 #80 決定留言為準，規格 PR 尚未合併] → 合併後以 `/spectra-ingest` 對齊；門檻放在 ParamSet，調整只需新版本。
- [區段在暫停與中斷邊界切斷，會出現不足 60 秒的短區段] → 熱量與努力值依秒累計，總量不受影響；詳情頁區段數會比「時長 ÷ 60」多幾段。
- [一天多筆長軌跡的重算時間] → 每點只走訪一次（O(點數)），1 小時約 3,600 點；以 6 筆 1 小時軌跡的單元測試量測重算時間不超過 1 秒（NFR-EFF-02），此為估計，以該測試結果為準。

## Migration Plan

1. 新 migration：`segments.status` check constraint 改為四個值；`effort_snapshots` 新增 `kcal_breakdown`，`save_activity_results` 寫入它；`create or replace function public.get_compute_context` 加上 `paramsVersion` 與 `paramSets`，權限照舊只給 `service_role`。
2. ParamSet `2026-12-10.1` 同時寫進這個 migration 與 `supabase/seed.sql`（都用 `on conflict do nothing`）：`db push` 不會跑 seed，放進 migration，驗證用與開發專案推送時就有新版本。之後的 migration `20261211020000` 讓 `paramSets` 回傳全部版本，`20261212010000` 讓最新版本只依 `version` 排序。
3. 部署 Edge Function。舊快照不動；之後的新紀錄用新公式與新版本。
4. 向使用者確認目標為共用開發專案後，執行 `node supabase/scripts/runRecomputeAll.ts --env .env.test.local --confirm <dev 專案 ref>` 一次，記錄輸出。
5. 回滾：還原 Edge Function；migration 的 check constraint 放寬、新增的 `kcal_breakdown` 欄位與 `get_compute_context` 多出的欄位，舊程式都會忽略。

## Open Questions

無待決事項。2026-12-11 使用者確認的決定：

1. 異常與閒置採嚴格比較，剛好等於上限或門檻都算 counted（見「區段狀態依序判斷 signal_lost、over_speed、idle、counted」）。
2. `signal_lost` 只判斷 `web_gps`，匯入的 GPX 結果不變（見「預留暫停時段與 signal_lost 區段」）。
3. calories.md 的 AC-KCAL-06「待確認」註記，以及 Segment「非 counted 係數為 0」與 `signal_lost` 計努力值的衝突，由 #80 的規格 PR 處理，本 change 不改 `docs/specs/`。
4. 手動紀錄照同一套區段規則（見「手動紀錄以整筆平均速度切區段」）；表單速度提醒屬於 #31。
5. 實作完成後全量重算一次（見「上線後對開發環境全量重算一次」）。
6. #83 需要的熱量明細由本 change 提供（見「快照保存各速度區間的熱量明細」）。

另：`src/types/api/activities.ts` 把 `kcalByMet` 描述為「各 MET 的熱量小計」，與 `02-activity/README.md`「MET → 分鐘數」不一致；本 change 以規格為準並修正描述。
