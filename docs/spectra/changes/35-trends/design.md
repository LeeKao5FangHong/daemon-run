## Context

後端已提供 `GET /api/v1/trends/summary`（period、anchorDate）、`/trends/weekly-kcal`（from、to）、`/trends/personal-records`，Zod schema 在 `src/types/api/trends.ts`。前端沒有目前使用者的 Hook。

## Goals / Non-Goals

**Goals:** 一個唯讀的趨勢頁，直接呈現既有 API 的資料。

**Non-Goals:** 見 proposal；不改後端。

## Decisions

### 放在 history 模組

趨勢屬於「紀錄查閱」模組。檔案放 `src/features/history/trends/`，API 介面獨立為 `trendsApi`，因為現有 `activityApi` 仍是範例資料，兩者不能混在一起。

### 元件與 Hook

照規格元件表：TrendsPage、PeriodSwitcher、MetricCard、WeeklyKcalBarChart、PersonalRecordList、StreakCard、useTrends、usePersonalRecords。MetricCard 目前只有本頁使用，先放在功能資料夾。

### 單位與時區

`trendsApi.getProfile` 呼叫 `GET /api/v1/me/profile`，取 unitSystem 與 timezone。「今天」依使用者時區算成 anchorDate（NFR-TRD-02）。距離與配速用 `src/lib/units.ts`。

### 長條圖

Recharts 堆疊長條圖，顯示到選取期間結束日為止的 8 週。圖下方每週一個按鈕（鍵盤可操作），點長條或按鈕都顯示該週各類型熱量與合計，文字標出類型名稱（NFR-TRD-03）。

### 比較的呈現

顯示「比上週／上月 +N」「-N」或「持平」，不用顏色表達好壞（設計原則：不懲罰不運動）。

## Implementation Contract

- 行為：開 `/trends` 看到本週總量與增減；可切月、往前往後；看到每週熱量圖、個人紀錄、目前與最長連續週數。
- 失敗：任一查詢失敗顯示 ErrorState 與重試；載入中顯示 LoadingState；沒有紀錄的個人紀錄項目顯示「—」。
- 驗證：Vitest 以 `vi.spyOn(trendsApi, …)` 測各 AC。
- 範圍：只動 proposal Impact 列的檔案。

## Risks / Trade-offs

- 連續週數用目前的目標判斷過去每週（後端現況），改目標後數字可能不符 #54 的新規定。
- jsdom 沒有版面尺寸，長條本身的點擊無法自動測試，測試走週按鈕，長條點擊需人工確認。
