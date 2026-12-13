## 1. 後端

- [x] 1.1 新增 migration `supabase/migrations/20261213030000_trend_summary_year.sql`，以 `create or replace` 讓 `public.get_trend_summary` 接受 `year`：本期為 anchorDate 所在曆年 1/1–12/31，上期為前一曆年；不支援的 period 訊息改為 `period must be week, month or year`（FR-TRD-07、NFR-TRD-02、NFR-COM-10 檢查項：依 local_date 切分）。完成條件：`npx supabase db push --dry-run` 對 verify 專案只列出這個檔案，push 後函式可執行。對應需求：Trend endpoints return period totals, weekly kcal and personal records；設計：年期間以 local_date 的曆年切分，上期為前一曆年、以新的 migration 用 create or replace 更新函式。
- [x] 1.2 `trendSummaryQuerySchema.period` 加入 `year`，`/trends/summary` 路由摘要與說明改為週／月／年（FR-TRD-01、07）。完成條件：Vitest 測試 `FR-TRD-07 trend summary query accepts year` 通過；lint、format:check、typecheck 通過。對應需求：Trend endpoints return period totals, weekly kcal and personal records；設計：schema 與 PR #93 做相同的一行改動。

## 2. 測試

- [x] 2.1 [after: 1.1, 1.2] `supabase/tests/trends.test.ts` 新增 `FR-TRD-07 yearly totals compare with last year`：2026-01-01、2026-12-31、2025-12-31、2025-01-01、2024-12-31 各一筆，anchorDate 2026-06-15，本期 2026-01-01–2026-12-31 共 2 筆、上期 2025-01-01–2025-12-31 共 2 筆，2024-12-31 不計入。完成條件：`npm run test:db -- --mode verify` 中此測試與 AC-TRD-01、AC-TRD-02 通過；`npm test`、lint、format:check、typecheck 通過。
