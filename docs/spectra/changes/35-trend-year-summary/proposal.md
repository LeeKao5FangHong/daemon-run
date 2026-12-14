涵蓋規格：`docs/specs/03-record-view/trends.md` 的 FR-TRD-01（週、月、年切換與同期比較）、FR-TRD-02（總量指標）；NFR-TRD-01、NFR-TRD-02；AC-TRD-01、AC-TRD-02、AC-TRD-11；NFR-COM-02、NFR-COM-10。規格調整（年檢視改列 MVP、同期比較、AC-TRD-11）在同一個 PR 的 `docs/specs/` 修改中，經使用者同意。

## Why

PR #93（趨勢頁）已在前端提供「週／月／年」切換並送出 `period=year`，但後端 `get_trend_summary` 只接受 `week`、`month`；PR #93 把「後端支援 year」列為合併前提。另外，目前還在進行的週期（例如 12/13 的本月）拿去和上個月整月比較，數字一定偏低，使用者決定改成「進行中的週期比到同一天」。

## What Changes

- `get_trend_summary` 接受 `period = 'year'`：一年為 anchorDate 所在年份的 1/1–12/31，上期為前一年。
- 週、月、年都改為同期比較：anchorDate 所在週期包含「今天」（依使用者個人資料的時區）時，本期只算到今天，上期算到上一個週期的同一天（週往前 7 天、月往前一個月、年往前一年）；上期沒有同一天時算到上期最後一天（3/31 對 2/28；2/29 對前一年 2/28）。已結束的週期整期對整期。
- 回應的 `from`、`to` 改為實際加總的日期範圍（進行中週期的 `to` 為今天，上期 `to` 為同期截止日）；欄位與型別不變。
- 新增只給 service_role 的 `public.get_trend_ranges(period, anchorDate, today)` 算出兩期日期範圍，`get_trend_summary` 以使用者時區的今天呼叫它；讓「今天」可以在測試中指定。
- `GET /api/v1/trends/summary` 的 `period` 加入 `year`；`periodTotalsSchema` 的 `from`／`to` 說明改為實際加總範圍。屬向後相容的擴充，仍在 `/api/v1`。

## Non-Goals (optional)

- FR-TRD-07（配速趨勢、強度分布、文字摘要）：規格標為「後續」，本次不做。
- 前端顯示（PR #93 的區間文字、「比上週」等用詞）：不在本 change 修改，影響列在 PR 說明。
- 每週熱量長條圖、個人紀錄、持續運動週數。

## Capabilities

### New Capabilities

（無）

### Modified Capabilities

- `api-endpoints`: 「Trend endpoints return period totals, weekly kcal and personal records」加入年期間，並改為進行中週期比到同一天。

## Impact

- Migration：supabase/migrations/20261213030000_trend_summary_year.sql（已套用到 verify 的 year 版本）；新增 supabase/migrations/20261213040000_trend_summary_same_day.sql（同期比較與 `get_trend_ranges`）
- src/types/api/trends.ts：`period` 列舉加入 `year`；`from`／`to` 說明
- supabase/functions/api/routes/trends.ts：路由摘要與說明文字
- 測試：supabase/tests/trends.test.ts（test:db）、src/types/api/trends.test.ts（Vitest）
- 跨模組影響：紀錄查閱（PR #93 趨勢頁顯示的區間會變成實際比較範圍）；會員、運動紀錄、紀錄編修、通知、徽章：無

## Open questions

- AC-TRD-10 已在先前的規格修改中刪除；新 AC 依指示編為 AC-TRD-11，不重用 10，`covers` 寫為 `AC-TRD-01..09, AC-TRD-11`。
- anchorDate 在未來（尚未開始的週期）時：規格沒寫，本 change 視為非進行中週期，整期對整期（結果為空的本期）。
