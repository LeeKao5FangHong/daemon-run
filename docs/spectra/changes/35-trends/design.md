## Context

後端已提供 `GET /api/v1/trends/summary`（period、anchorDate）、`/trends/weekly-kcal`（from、to）、`/trends/personal-records`，Zod schema 在 `src/types/api/trends.ts`。前端沒有目前使用者的 Hook。

## Goals / Non-Goals

**Goals:** 一個唯讀的趨勢頁，直接呈現既有 API 的資料。

**Non-Goals:** 見 proposal；不改後端程式與資料庫。

## Decisions

### 放在 history 模組

趨勢屬於「紀錄查閱」模組。檔案放 `src/features/history/trends/`，API 介面獨立為 `trendsApi`，因為現有 `activityApi` 仍是範例資料，兩者不能混在一起。

### 元件與 Hook

照規格元件表：TrendsPage、PeriodSwitcher、MetricCard、WeeklyKcalBarChart、PersonalRecordList、StreakCard、useTrends、usePersonalRecords。MetricCard 目前只有本頁使用，先放在功能資料夾。

### 單位與時區

`trendsApi.getProfile` 呼叫 `GET /api/v1/me/profile`，取 unitSystem 與 timezone。「今天」依使用者時區算成 anchorDate（NFR-TRD-02）。距離與配速用 `src/lib/units.ts`。

### 長條圖

Recharts 堆疊長條圖，顯示到選取期間結束日為止的 8 週。圖下方每週一個按鈕（鍵盤可操作），點長條或按鈕都顯示該週各類型熱量與合計，文字標出類型名稱（NFR-TRD-03）。

### 年範圍

`period` 加 `year`；`anchorFor` 往前後翻時取該年 1 月 1 日。資料庫函式目前只收 week、month，年範圍在後端支援前會顯示載入失敗，所以切換器暫時不列出「年」；後端支援後取消 `PeriodSwitcher` 的註解並恢復測試。長條圖仍是最近 8 週。

### 頁首與版面

`PageFrame`（原 `NotifyPageFrame`）放在 `src/components/`，通知兩頁與趨勢頁共用，`AppLayout` 把 `/trends` 列為自己畫頁首的頁面。桌機版（md 以上）頁首放 `StreakRing`，手機版顯示 `StreakCard`；圓環比例是目前週數除以最長週數，最長為 0 時是空環。這個比例規格沒有定義。個人紀錄分兩張卡，左 3 右 2。

### 快取失效

`trendKeys` 放在 `queryKeys.ts`；新增、編修、刪除紀錄成功後讓 `trendKeys.all` 失效。

### 比較的呈現

顯示「比上週／上月／上年 +N」「-N」或「持平」，不用顏色表達好壞（設計原則：不懲罰不運動）。

## Implementation Contract

- 行為：開 `/trends` 看到本週總量與增減；可切月、年、往前往後；看到每週熱量圖、個人紀錄、目前與最長持續週數。
- 失敗：任一查詢失敗顯示 ErrorState 與重試；載入中顯示 LoadingState；沒有紀錄的個人紀錄項目顯示「—」。
- 驗證：Vitest 以 `vi.spyOn(trendsApi, …)` 測各 AC。
- 範圍：只動 proposal Impact 列的檔案。

## Risks / Trade-offs

- 年範圍在後端支援前無法取得資料，選項暫時隱藏。
- 持續週數的後端計算還是舊的每週目標，新規格（每週至少 1 天有紀錄）要等後端改。前端不受影響。
- jsdom 沒有版面尺寸，長條本身的點擊無法自動測試，測試走週按鈕，長條點擊需人工確認。
