## Context

累計爬升、下降在後端三處各自計算（GPS 上傳摘要 `summarizeGpsTrack`、GPX 匯入摘要 `summarizeTrack`、區段累計 `cumulativeTrack`），都是相鄰兩點逐點加總，沒有濾波。前端紀錄中畫面 `addFix` 用 3 m 門檻與「參考高度」的做法，只算爬升。FR-REC-25 定下規則：相對參考高度變化滿門檻才計入（GPS 即時紀錄 10 m、GPX 匯入 2 m），爬升、下降各自有參考高度，暫停與訊號中斷後重新起算。

可調整的計算參數依 `docs/specs/shared/data-conventions.md` 存在 ParamSet，計算時取最新版本（`created_at` 最新）；先前 `signalLost` 也是以「新版本加新鍵、舊版本沒有這個鍵就不啟用」的方式加入。

## Goals / Non-Goals

**Goals:**

- 三處後端計算用同一個函式，門檻依來源取用；區段爬升加總等於整筆爬升。
- 門檻（GPS 10 m、GPX 2 m）存在 ParamSet，舊參數版本重算的結果不變（NFR-REC-02）。
- 紀錄中畫面的爬升用同一門檻。

**Non-Goals:**

- 重算已存紀錄的 `ascentM`、`descentM`：由團隊另外決定。
- 高度抹平（中位數、移動平均）。
- 前端偵測訊號中斷並重設參考高度。

## Decisions

### 共用高度累計函式 createElevationAccumulator

新增 `supabase/functions/_shared/elevation.ts`，匯出 `createElevationAccumulator(stepM)`，三處後端計算都改用它，不再各自比較相鄰兩點。

替代方案：在三處各自加上門檻判斷。捨棄原因是三份邏輯容易再次分歧，這次的錯誤就是三處都漏掉同一件事。

前端 `liveTrack.ts` 不 import 這個檔案：前端程式不依賴 `supabase/functions`（目前依賴方向只有後端 import `src/types`）。前端保留自己的實作，以註解指向 FR-REC-25。

### 參考高度門檻而非抹平

用 FR-REC-25 的參考高度規則（遲滯門檻），不做中位數抹平。issue #163 留言試算：10 m 門檻、不抹平與「30 秒抹平 + 3 m」結果相同，實作較簡單；30 秒抹平再加 10 m 會削過頭。

### GPX 匯入另用 2 m 門檻

issue #163 補充留言：一筆 Garmin 匯出的 GPX（氣壓計高度）直接加總 755 m，Strava 449 m；2 m 門檻 479 m，10 m 門檻 247 m。氣壓計高度雜訊小，10 m 會削掉實際的坡，所以 GPX 匯入用 ParamSet 新鍵 `gpxAscentStepM`（2 m），GPS 即時紀錄維持 `ascentStepM`（10 m）。手機 App 匯出的 GPX 高度不是氣壓計量測時，2 m 仍可能偏高，記入 Risks。

### ParamSet 新增 ascentStepM 版本 2026-12-19.1

ParamSet 新鍵 `ascentStepM`（number，公尺），以 migration 新增版本 `2026-12-19.1`，內容為 `2026-12-10.1` 加上 `"ascentStepM": 10, "gpxAscentStepM": 2`；`supabase/seed.sql` 寫入同一筆。`Params` 型別加上選填的 `ascentStepM?: number` 與 `gpxAscentStepM?: number`，讀取時缺鍵視為 0。

門檻 0 時規則等同逐點加總，舊版本重算結果與現在相同。替代方案是把 10 寫成程式常數，捨棄原因是會讓舊快照依舊版本重算時得到不同結果，違反 NFR-REC-02。

### 區段累計與整筆摘要用相同的重設條件

`cumulativeTrack` 目前只在跨暫停時不計高度差，`summarizeGpsTrack` 另外在兩點間隔達到 `signalLost.gapSec` 時也不計。改為兩處都在「跨暫停」或「間隔達到 `signalLost.gapSec`（有這個參數時）」時呼叫 `reset()`，讓區段爬升加總等於整筆爬升。

### 前端紀錄中門檻改為 10 m

`liveTrack.ts` 的 `ASCENT_STEP_M` 由 3 改為 10；`startNewLeg`（暫停後呼叫）把 `altRef` 設回 `null`，從下一點重新起算。

## Implementation Contract

**介面**

```ts
// supabase/functions/_shared/elevation.ts
export interface ElevationAccumulator {
  /** 加入下一個高度；null（這一點沒有高度）視同中斷，下一個高度重新起算 */
  add(altM: number | null): void;
  /** 下一個非 null 高度成為爬升與下降的參考高度 */
  reset(): void;
  readonly ascentM: number;
  readonly descentM: number;
}
export function createElevationAccumulator(stepM: number): ElevationAccumulator;
```

規則（FR-REC-25）：第一個高度（或 `reset()` 後第一個）同時成為爬升參考與下降參考。之後每個高度 `a`：

- 爬升：`a < 爬升參考` 時爬升參考改為 `a`；`a - 爬升參考 >= stepM` 時 `ascentM += a - 爬升參考`，爬升參考改為 `a`。
- 下降：`a > 下降參考` 時下降參考改為 `a`；`下降參考 - a >= stepM` 時 `descentM += 下降參考 - a`，下降參考改為 `a`。
- `stepM` 為 0 時結果等於逐點正負高度差的加總（只算相鄰兩點都有高度的差，與舊實作相同）。
- 高度為 null 時視同中斷，兩個參考高度清空，下一個高度重新起算。

**行為**

- `summarizeGpsTrack(upload, params)`：可用點（範圍內、精度不差於 `signalLost.hAccM`）依序 `add`；與前一個可用點之間跨暫停或間隔達 `signalLost.gapSec` 時先 `reset()`。門檻取 `params.ascentStepM ?? 0`。回傳的 `ascentM`、`descentM` 四捨五入到 0.1。
- `summarizeTrack(track, idleSpeedKmh, ascentStepM)`：新增第三個參數，所有點依序 `add`（GPX 沒有暫停與中斷偵測）。`activityWrites.ts` 的 GPX 匯入傳入 `paramSet.params.gpxAscentStepM ?? 0`。
- `cumulativeTrack`：累計爬升序列改由累計器在每一點的 `ascentM` 取得，重設條件與 `summarizeGpsTrack` 相同；門檻 GPX 來源取 `gpxAscentStepM ?? 0`，其他來源取 `ascentStepM ?? 0`。各區段 `ascentM` 加總與整筆 `ascentM` 相差不超過 0.1 m。
- 紀錄中畫面：高度相對最低參考點上升滿 10 m 才計入；暫停後從下一點重新起算；沒有高度資料時仍顯示「—」（AC-REC-15）。

**驗收**

- `elevation.test.ts`：AC-REC-29（100–108 m 抖動，爬升與下降都是 0）、AC-REC-30（100→160 m 每點 +1，爬升 60、下降 0）、門檻 0 等於逐點加總、`reset()` 後不計跨越的高度差、null 高度之後重新起算且門檻 0 時與舊實作相同。
- `gpsUpload.test.ts`：以上傳軌跡驗證 AC-REC-29、AC-REC-30；既有「跳過暫停」測試的高度改成能通過 10 m 門檻的數值。
- `gpx.test.ts`：以 2 m 門檻驗證 AC-REC-31（100–101 m 跳動，爬升與下降都是 0）、AC-REC-32（100、103、100、103、100 m，爬升 6、下降 6）。
- `compute.test.ts`：GPS 與 GPX 來源的區段爬升加總都等於各自摘要的整筆爬升。
- `liveTrack.test.ts`：10 m 門檻與暫停後重設。
- `npm run lint`、`npm run format:check`、`npm run typecheck` 與單元測試通過。

**範圍**

- 範圍內：上述三個後端函式、ParamSet migration 與 seed、測試輔助 `supabase/tests/helpers/params.ts`、前端 `liveTrack.ts`。
- 範圍外：重算舊紀錄、修改 `recompute.ts`（它使用已存的 `ascentM`，不重新從軌跡計算）、API 介面與前端顯示格式。

## Risks / Trade-offs

- [舊紀錄維持偏高的爬升] → 重算時 `recompute.ts` 依每筆紀錄快照上的參數版本計算（`paramSetFor`），舊紀錄沒有 `ascentStepM`，整筆與區段爬升都不變；是否改用新版本重算記入 Open Questions。
- [高度差不到 10 m 的小坡不計入] → 規格接受的取捨（issue #163 留言）；AC-REC-30 確認持續上坡不被削掉。
- [手機 App 匯出、高度非氣壓計量測的 GPX 用 2 m 仍偏高] → GPX 不一定標明高度來源，issue #163 列為團隊決定能否接受；之後可調整 ParamSet 的 `gpxAscentStepM`。
- [只用一筆平路紀錄試算過] → PR 記錄修正前後數值；之後若有上坡實測與預期差距大，調整 ParamSet 的 `ascentStepM` 即可，不需改程式。
- [前端不偵測訊號中斷，紀錄中爬升與上傳後結果可能略有差異] → 上傳後的結果才是存下的值；差異只在有中斷的紀錄。

## Migration Plan

1. 部署 migration `20261219010000_add_ascent_step_param.sql` 新增 ParamSet `2026-12-19.1`，之後的新紀錄自動套用。
2. Edge Function 部署後新程式讀取 `ascentStepM`、`gpxAscentStepM`；在 migration 之前部署也安全（舊版本沒有鍵，門檻為 0，結果與現在相同）。
3. 回復：刪除 `2026-12-19.1` 這筆 ParamSet 即回到逐點加總；已用新版本建立的紀錄保留濾波後的值。

## Open Questions

- 舊紀錄要不要重算 `ascentM`、`descentM`（以及「最大爬升」個人紀錄）：issue #163 驗收條件列為團隊決定，本次不處理。
