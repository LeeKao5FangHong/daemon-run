**涵蓋的規格**

- `docs/specs/02-activity/recording.md`：FR-REC-25、AC-REC-29..32（本分支的規格 commit 新增），以及 FR-REC-08（紀錄中畫面的爬升）
- `docs/specs/02-activity/README.md`：Activity 的 `ascentM / descentM`「濾波後累計值」、參數表「爬升門檻 GPS 即時紀錄 10 m、GPX 匯入 2 m」

## Problem

GPS 與 GPX 紀錄的累計爬升嚴重偏高。issue #163 的一筆平地自行車紀錄（2635 點）在 App 顯示爬升 365 m，同一趟氣壓計手錶只有 28 m。爬升會影響紀錄詳情、「最大爬升」個人紀錄與努力值的爬升加成，所以偏高的值會一路傳下去。

## Root Cause

後端有三個地方各自累計高度，三處都是「相鄰兩點高度上升就加總」，沒有任何濾波：

- `supabase/functions/_shared/gpsUpload.ts` 的 `summarizeGpsTrack`：GPS 即時紀錄上傳時寫進 Activity 的 `ascentM`、`descentM`
- `supabase/functions/_shared/gpx.ts` 的 `summarizeTrack`：GPX 匯入時寫進 Activity 的 `ascentM`、`descentM`
- `supabase/functions/_shared/compute.ts` 的 `cumulativeTrack`：每個計算區段的 `ascentM`

GPS 高度的雜訊常有數公尺，平地上下抖動也會被逐點加總。前端紀錄中畫面（`src/features/record/liveTrack.ts`）有 3 m 門檻，但門檻太小（issue 試算仍有 168 m），而且後端沒有。

## Proposed Solution

- 新增後端共用的高度累計函式，依 FR-REC-25 的規則計算爬升與下降：高度低於參考高度就把參考高度移到這一點，高出參考高度滿門檻才計入差值；下降反過來，另有自己的參考高度；跨暫停或訊號中斷時重新起算。三處都改用這個函式。
- 門檻放進 ParamSet（新增版本 `2026-12-19.1`：GPS 即時紀錄用新鍵 `ascentStepM` 值 10；GPX 匯入用新鍵 `gpxAscentStepM` 值 2，因為 GPX 高度多由氣壓計量測，issue #163 補充試算顯示 10 m 會削掉實際的坡）。沒有這些鍵的舊版本門檻為 0，結果與現在逐點加總相同，維持 NFR-REC-02「同一參數版本重算結果一致」。
- 前端紀錄中畫面的門檻由 3 m 改為 10 m，暫停後重新起算參考高度。
- 測試涵蓋 AC-REC-29（平地抖動爬升為 0）、AC-REC-30（持續上坡爬升等於高度差）與 GPX 的 AC-REC-31、AC-REC-32，並用 issue 的原始軌跡試算修正前後的數值。

## Capabilities

- New Capabilities: `ascent-filter`（GPS 與 GPX 紀錄累計爬升、下降的濾波規則）
- Modified Capabilities: 無

## Non-Goals

- 舊紀錄重算：已存的 `ascentM` 不會自動改變，要不要重算由團隊另外決定（issue #163 驗收條件最後一項）。
- 高度抹平（中位數濾波等）：issue 試算顯示 10 m 門檻已足夠，不另外抹平。
- 前端紀錄中畫面偵測訊號中斷並重設參考高度：前端只在暫停時重設，紀錄中的爬升與上傳後的結果在有訊號中斷時可能略有差異。

## Success Criteria

- AC-REC-29：平地軌跡高度在 100–108 m 之間跳動，上傳後 `ascentM`、`descentM` 都是 0。
- AC-REC-30：高度從 100 m 每點上升 1 m 到 160 m，上傳後 `ascentM` 為 60、`descentM` 為 0。
- AC-REC-31：GPX 高度在 100–101 m 之間跳動，匯入後 `ascentM`、`descentM` 都是 0。
- AC-REC-32：GPX 高度依序 100、103、100、103、100 m，匯入後 `ascentM` 為 6、`descentM` 為 6。
- 各區段 `ascentM` 加總等於整筆的 `ascentM`（同一套規則）。
- 用 issue #163 的原始軌跡試算，在 PR 記錄修正前（365 m）與修正後的爬升。issue 留言以 10 m 門檻試算為 43 m，這是估計值，演算法細節可能和本次不同，只作參考，不作通過條件。

## Impact

- 跨模組影響：
  - 運動紀錄：上傳與匯入的爬升、下降變小；努力值爬升加成隨之下降。
  - 紀錄查閱：詳情的爬升、「最大爬升」個人紀錄改用新值；舊的偏高紀錄在決定重算前會讓新紀錄難以打破。
  - 紀錄編修、會員、通知、徽章：無。
- Affected code:
  - New: supabase/functions/_shared/elevation.ts, supabase/functions/_shared/elevation.test.ts, supabase/migrations/20261219010000_add_ascent_step_param.sql
  - Modified: supabase/functions/_shared/gpsUpload.ts, supabase/functions/_shared/gpx.ts, supabase/functions/_shared/compute.ts, supabase/functions/api/services/activityWrites.ts, supabase/seed.sql, supabase/tests/helpers/params.ts, supabase/functions/_shared/gpsUpload.test.ts, supabase/functions/_shared/gpx.test.ts, src/features/record/liveTrack.ts, src/features/record/liveTrack.test.ts
