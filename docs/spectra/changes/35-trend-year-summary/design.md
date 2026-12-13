## Context

`public.get_trend_summary(p_period text, p_anchor_date date)`（migration 20261203110000_create_trend_functions.sql）依 `p_period` 算出本期與上期日期，再呼叫 `internal.period_totals` 以 `daily_summaries` 加總；目前只接受 week、month，其他值丟 `22023`。`GET /api/v1/trends/summary` 以 `trendSummaryQuerySchema` 驗證 `period` 後呼叫此函式。PR #93 的前端已送出 `period=year`，並把同一行 schema 改為 `['week','month','year']`。

## Goals / Non-Goals

**Goals:**

- 後端接受 `period=year`，回傳曆年總量與前一曆年總量，回應格式與週、月相同。

**Non-Goals:**

- 前端畫面（PR #93）、配速趨勢、強度分布、文字摘要（FR-TRD-07 其餘項目，後續）。
- 每週熱量與個人紀錄、持續運動週數算法。

## Decisions

### 年期間以 local_date 的曆年切分，上期為前一曆年

`v_from := date_trunc('year', p_anchor_date)::date`，`v_to := (v_from + interval '1 year')::date - 1`，上期為 `v_from - interval '1 year'` 到 `v_from - 1`。比照月的做法（上一個曆月，不是往前推同樣天數），因為使用者看「今年 vs 去年」；閏年多一天不調整。替代方案「往前 365 天」與月份做法不一致，捨棄。`local_date` 已依紀錄時區切分，所以年界線也依使用者時區（延伸 NFR-TRD-02）。

### 以新的 migration 用 create or replace 更新函式

不改已推到共用專案的 20261203110000 migration。新檔 `20261213030000_trend_summary_year.sql`（晚於其他分支的 20261213020000）只 `create or replace function public.get_trend_summary`，簽章不變，因此既有 `grant`／`revoke` 保留，不需重新授權。

### schema 與 PR #93 做相同的一行改動

`trendSummaryQuerySchema.period` 改為 `z.enum(['week','month','year'])`，與 PR #93 完全相同，兩邊先後合併不會衝突。本分支從 `dev` 開，不依賴 PR #93。

## Implementation Contract

- 行為：`GET /api/v1/trends/summary?period=year&anchorDate=2026-06-15` 回 200，`current.from = 2026-01-01`、`current.to = 2026-12-31`、`previous.from = 2025-01-01`、`previous.to = 2025-12-31`；總量欄位與週月相同，排除隱藏與已刪除紀錄。
- 介面：函式簽章 `get_trend_summary(text, date) returns jsonb` 不變；API 查詢參數 `period` 可為 `week`、`month`、`year`。
- 失敗：其他 `period` 值在 API 層由 Zod 回 400 `invalid_request`；直接呼叫函式時丟 `22023`，訊息為 `period must be week, month or year`。
- 驗收：test:db 的 `FR-TRD-07 yearly totals compare with last year` 通過，既有 `AC-TRD-01`、`AC-TRD-02` 仍通過；Vitest 確認 schema 接受 year、拒絕其他值。
- 範圍：只動 migration、`src/types/api/trends.ts`、`supabase/functions/api/routes/trends.ts` 的說明文字與測試；不動前端畫面。

## Risks / Trade-offs

- [規格把年檢視列為後續、沒有 AC] → 測試名稱以 FR-TRD-07 開頭，並在 PR 列為待規格負責人確認。
- [一年資料量] 年度加總走 `daily_summaries`，一年最多 366 列，與 NFR-TRD-01 的「有一年資料」情境相同量級（估計值，未實測）。
