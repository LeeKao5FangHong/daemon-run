## Context

`public.get_trend_summary(p_period text, p_anchor_date date)`（20261203110000_create_trend_functions.sql）依 `p_period` 算出本期與上期日期，再呼叫 `internal.period_totals` 以 `daily_summaries` 加總。第一版 change 以 `20261213030000_trend_summary_year.sql` 加入 year（已套用到 verify）。之後規格調整（使用者同意，同一個 PR）：年檢視改列 MVP，週、月、年都改成「進行中的週期比到同一天」（FR-TRD-01、AC-TRD-01、02、11）。使用者時區在 `profiles.timezone`；紀錄的 `local_date` 已依紀錄時區切分。PR #93 前端以 `current.from`／`current.to` 顯示區間，並以 `current.to` 決定長條圖最後一週。

## Goals / Non-Goals

**Goals:**

- 週、月、年三種週期，在包含今天時只比到同一天；已結束的週期整期對整期。
- 日期計算可以用指定的「今天」測試。

**Non-Goals:**

- 前端畫面與文字（PR #93）、FR-TRD-07 的配速趨勢、強度分布、文字摘要。
- 每週熱量、個人紀錄、持續運動週數。

## Decisions

### 年期間以 local_date 的曆年切分，上期為前一曆年

一年為 1/1–12/31，上期為前一個曆年，比照月以上一個曆月比較的做法（NFR-TRD-02）。

### 上期截止日以曆法往前推，不以經過天數

上期截止日 = `least(today - 位移, 上期最後一天)`，位移為週 7 天、月 `interval '1 month'`、年 `interval '1 year'`。Postgres 的月、年減法遇到不存在的日期會落在該月最後一天（3/31 − 1 個月 = 2/28；2028-02-29 − 1 年 = 2027-02-28），正好符合 FR-TRD-01 的「沒有同一天時算到最後一天」。替代方案「上期 = 上期開始 + 本期經過天數」在閏年的年比較會差一天（2028-03-01 會對到 2027-03-02），與「同一天」不符，捨棄。

### 「今天」依使用者個人資料的時區

`today := (now() at time zone profiles.timezone)::date`；沒有個人資料時用 UTC（API 層會先回 `profile_required`，實際不會走到）。anchorDate 所在週期滿足 `from <= today <= to` 才截止；週期已結束或尚未開始都整期對整期。

### 日期範圍抽成可指定今天的函式

新增 `public.get_trend_ranges(p_period text, p_anchor_date date, p_today date) returns jsonb`（`{currentFrom, currentTo, previousFrom, previousTo}`），`immutable`，只授權 `service_role`（`revoke ... from public, anon, authenticated`），test:db 以 admin client 呼叫並指定今天。`get_trend_summary`（security definer）以使用者時區的今天呼叫它。不支援的 period 丟 `22023`，訊息 `period must be week, month or year`。

### 回應的 from／to 為實際加總範圍

`current.to` 在進行中週期為今天，`previous.to` 為同期截止日；欄位與 Zod 型別不變，只改 `periodTotalsSchema` 的說明。替代方案「保留週期最後一天並新增截止欄位」需要改 schema 與前端型別；目前前端只用 from／to 顯示區間，顯示實際比較範圍更貼近 FR-TRD-01，所以不加欄位。

### 以新的 migration 更新，不改已套用到 verify 的檔案

`20261213030000_trend_summary_year.sql` 已套用到 verify，不再修改；新增 `20261213040000_trend_summary_same_day.sql` 建立 `get_trend_ranges` 並 `create or replace` `get_trend_summary`（簽章不變，授權保留）。

### schema 與 PR #93 做相同的一行改動

`trendSummaryQuerySchema.period` 為 `z.enum(['week','month','year'])`，與 PR #93 相同，先後合併不會衝突。

## Implementation Contract

- 行為：今天 2026-12-13（台北）時，`GET /api/v1/trends/summary?period=month&anchorDate=2026-12-13` 回 `current` 2026-12-01–2026-12-13、`previous` 2026-11-01–2026-11-13；`period=year` 回 2026-01-01–2026-12-13 與 2025-01-01–2025-12-13；anchorDate 在已結束週期時整期對整期。
- 介面：`get_trend_summary(text, date) returns jsonb` 簽章不變；新增 `get_trend_ranges(text, date, date) returns jsonb`，只給 service_role。
- 失敗：不支援的 period 在 API 層由 Zod 回 400 `invalid_request`；函式丟 `22023`。
- 驗收：test:db 中 AC-TRD-01、AC-TRD-02、AC-TRD-11 與 spec 的 Example 表各列通過；Vitest `AC-TRD-11 trend summary query accepts year` 通過。
- 範圍：migration、`src/types/api/trends.ts`、`supabase/functions/api/routes/trends.ts` 說明文字、測試；不改前端畫面。

## Risks / Trade-offs

- [PR #93 的區間文字] 進行中週期會顯示到今天（例如 12/1 – 12/13），「比上月」實際是「比上月同期」；文字是否調整由 PR #93 決定。長條圖以 `current.to` 為最後一週，仍是本週，不受影響。
- [依真實今天的整合測試] 端到端測試用台北的今天產生資料，跨午夜執行可能偶發失敗；固定日期的案例改用 `get_trend_ranges` 測。
