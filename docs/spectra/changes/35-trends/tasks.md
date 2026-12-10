## 1. 資料層

- [x] 1.1 trendsApi（summary、weekly-kcal、personal-records、profile）與 useTrends、usePersonalRecords：依使用者時區算出 anchorDate，週月與前後期間改變時重新取得（AC-TRD-01、02；NFR-COM-10）。完成條件：測試確認送出的 period 與 anchorDate；typecheck 通過。對應設計：放在 history 模組、元件與 Hook、單位與時區。

## 2. 畫面

- [x] 2.1 `/trends` 路由、導覽列項目、TrendsPage、PeriodSwitcher、MetricCard：顯示總量與增減，可切週月；載入與錯誤可重試（AC-TRD-01、02；NFR-COM-08）[after: 1.1]。完成條件：帶 AC 編號的測試通過。對應需求：Period totals with comparison、Loading and failure states；設計：比較的呈現。
- [x] 2.2 安裝 recharts，WeeklyKcalBarChart：8 週堆疊長條，點長條或週按鈕顯示各類型與合計（AC-TRD-03；NFR-TRD-03）[after: 2.1]。完成條件：AC-TRD-03 測試通過，套件加進 react-patterns.md「套件」表。對應需求：Weekly kcal chart；設計：長條圖。
- [x] 2.3 PersonalRecordList 與 StreakCard：五項個人紀錄與目前連續週數，依單位顯示，沒有資料顯示「—」（AC-TRD-06、07；FR-TRD-04）[after: 2.2]。完成條件：帶 AC 編號的測試通過。對應需求：Personal records and streak。

## 3. 檢查

- [ ] 3.1 360 px 與桌機版面、鍵盤操作、不只靠顏色（NFR-COM-05、06、NFR-TRD-03）[after: 2.3]。完成條件：瀏覽器人工確認；lint、format:check、typecheck、test、build 通過。
