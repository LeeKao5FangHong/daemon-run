## 1. 後端

- [x] 1.1 新增 migration `supabase/migrations/20261213030000_trend_summary_year.sql`，以 `create or replace` 讓 `public.get_trend_summary` 接受 `year`：本期為 anchorDate 所在曆年 1/1–12/31，上期為前一曆年；不支援的 period 訊息改為 `period must be week, month or year`（FR-TRD-07、NFR-TRD-02、NFR-COM-10 檢查項：依 local_date 切分）。完成條件：`npx supabase db push --dry-run` 對 verify 專案只列出這個檔案，push 後函式可執行。對應需求：Trend endpoints return period totals, weekly kcal and personal records；設計：年期間以 local_date 的曆年切分，上期為前一曆年、以新的 migration 用 create or replace 更新函式。
- [x] 1.2 `trendSummaryQuerySchema.period` 加入 `year`，`/trends/summary` 路由摘要與說明改為週／月／年（FR-TRD-01、07）。完成條件：Vitest 測試 `FR-TRD-07 trend summary query accepts year` 通過；lint、format:check、typecheck 通過。對應需求：Trend endpoints return period totals, weekly kcal and personal records；設計：schema 與 PR #93 做相同的一行改動。

## 2. 測試

- [x] 2.1 [after: 1.1, 1.2] `supabase/tests/trends.test.ts` 新增 `FR-TRD-07 yearly totals compare with last year`：2026-01-01、2026-12-31、2025-12-31、2025-01-01、2024-12-31 各一筆，anchorDate 2026-06-15，本期 2026-01-01–2026-12-31 共 2 筆、上期 2025-01-01–2025-12-31 共 2 筆，2024-12-31 不計入。完成條件：`npm run test:db -- --mode verify` 中此測試與 AC-TRD-01、AC-TRD-02 通過；`npm test`、lint、format:check、typecheck 通過。

變更紀錄（規格調整後）：1.1 的年邊界仍有效，但 1.2、2.1 的測試名稱改用 AC-TRD-11；2.1 以 anchorDate 2026-06-15 斷言整年的做法被「進行中週期比到同一天」取代（今天 2026-12-13 時 2026 年仍在進行），由 4.1 改寫為已結束的 2025 年整期對整期。

## 3. 同期比較

- [x] 3.1 新增 migration `supabase/migrations/20261213040000_trend_summary_same_day.sql`：建立只給 service_role 的 `public.get_trend_ranges(p_period, p_anchor_date, p_today)`，回傳 `{currentFrom, currentTo, previousFrom, previousTo}`；週期包含 today 時本期截到 today，上期截到 `least(today − 位移, 上期最後一天)`，否則整期對整期；`get_trend_summary` 以使用者時區（`profiles.timezone`）的今天呼叫它，`from`／`to` 回傳實際加總範圍（FR-TRD-01、NFR-TRD-02、NFR-COM-10 檢查項：今天依使用者時區）。完成條件：verify dry-run 只列出此檔，push 成功；test:db 的 `get_trend_ranges` Example 案例通過。對應需求：Trend endpoints return period totals, weekly kcal and personal records；設計：上期截止日以曆法往前推，不以經過天數、「今天」依使用者個人資料的時區、日期範圍抽成可指定今天的函式、以新的 migration 更新，不改已套用到 verify 的檔案。
- [x] 3.2 `periodTotalsSchema` 的 `from`／`to` 說明改為實際加總範圍，Vitest 測試名稱改為 `AC-TRD-11 trend summary query accepts year`（FR-TRD-01）。完成條件：Vitest 通過；lint、format:check、typecheck 通過。對應需求：Trend endpoints return period totals, weekly kcal and personal records；設計：回應的 from／to 為實際加總範圍。

## 4. 同期比較的測試

- [x] 4.1 [after: 3.1] test:db：以 `get_trend_ranges` 測 spec 的 Example（AC-TRD-01 週三、AC-TRD-02 12/13、AC-TRD-11 年、3/31 對 2/28、2028-02-29 對 2027-02-28、已結束的月與年整期對整期）；以台北的今天端到端測 AC-TRD-01（本週到今天對上週同一天）、AC-TRD-02（本月到今天對上月同一天）、AC-TRD-11（今年到今天對去年同一天），各含一筆超過上期截止日而不計入的紀錄（截止日已是上期最後一天時省略）；既有的週、月與年整期測試改為已結束週期整期對整期。完成條件：`npm run test:db -- --mode verify` 全部通過；`npm test`、lint、format:check、typecheck 通過。
