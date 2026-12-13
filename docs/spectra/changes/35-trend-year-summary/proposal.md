涵蓋規格：`docs/specs/03-record-view/trends.md` 的 FR-TRD-01、FR-TRD-02（週月比較與總量，沿用其行為延伸到年）、FR-TRD-07（年檢視，僅年度總量與上期比較的後端部分）；NFR-TRD-01、NFR-TRD-02；NFR-COM-02、NFR-COM-10。沒有對應「年」的 AC 編號（見 Open questions）。

## Why

PR #93（趨勢頁）已在前端提供「週／月／年」切換並送出 `period=year`，但後端 `get_trend_summary` 只接受 `week`、`month`，選「年」會載入失敗；PR #93 把「後端支援 year」列為合併前提。團隊要求在 MVP 截止前補上後端，讓趨勢頁可以合併。

## What Changes

- `get_trend_summary` 接受 `period = 'year'`：本期為 `anchorDate` 所在年份的 1 月 1 日到 12 月 31 日，上期為前一年的 1 月 1 日到 12 月 31 日；總量欄位與週、月相同（`from`、`to`、`kcal`、`movingSec`、`activityCount`、`activeDays`、`distanceMByType`）。
- 不支援的 `period` 錯誤訊息改為列出 week、month、year。
- `GET /api/v1/trends/summary` 的查詢參數 `period` 加入 `year`（`src/types/api/trends.ts` 的 `trendSummaryQuerySchema`）；路由摘要文字改為「週／月／年」。屬向後相容的擴充，仍在 `/api/v1`。

## Non-Goals (optional)

- FR-TRD-07 其餘項目（配速趨勢、強度分布、文字摘要）：規格標為「後續」，本次不做。
- 前端的「年」切換：已在 PR #93 完成，本 change 不改前端畫面。
- 每週熱量長條圖、個人紀錄、持續運動週數的算法（#105）：不受「年」影響，不在本次範圍。

## Capabilities

### New Capabilities

（無）

### Modified Capabilities

- `api-endpoints`: 「Trend endpoints return period totals, weekly kcal and personal records」加入年期間的總量與上一年比較。

## Impact

- 新增 migration：supabase/migrations/20261213030000_trend_summary_year.sql（以 `create or replace` 更新 `public.get_trend_summary`）
- src/types/api/trends.ts：`period` 列舉加入 `year`（與 PR #93 的同一行改動相同，合併時不會衝突）
- supabase/functions/api/routes/trends.ts：路由摘要與說明文字
- 測試：supabase/tests/trends.test.ts（test:db）、src/types/api 的 Vitest schema 測試
- 跨模組影響：紀錄查閱（趨勢頁 PR #93 依賴本 change）；會員、運動紀錄、紀錄編修、通知、徽章：無

## Open questions

- 「年」屬 FR-TRD-07（範圍：後續），但 PR #93 已提前做前端並要求後端支援；本 change 依團隊要求實作，規格是否把年檢視改列 MVP 需由規格負責人決定（不在本 change 修改 `docs/specs/`）。
- `docs/specs/` 沒有「年」的 AC，也沒寫年的邊界；NFR-TRD-02 只提到週與月依使用者時區切分。本 change 比照月：以 `local_date`（已依紀錄時區切分）取曆年 1/1–12/31，上期為前一個曆年（閏年與平年天數不同，與「月」比較上一個曆月的做法一致）。
- FR-TRD-01 寫「與上一個同長度區間比較」，月與年都以上一個曆月／曆年為準，天數可能不同；規格是否接受此解讀需確認。
