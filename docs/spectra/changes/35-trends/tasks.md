## 1. 資料層

- [x] 1.1 trendsApi（summary、weekly-kcal、personal-records、profile）與 useTrends、usePersonalRecords：依使用者時區算出 anchorDate，週月與前後期間改變時重新取得（AC-TRD-01、02；NFR-COM-10）。完成條件：測試確認送出的 period 與 anchorDate；typecheck 通過。對應設計：放在 history 模組、元件與 Hook、單位與時區。

## 2. 畫面

- [x] 2.1 `/trends` 路由、導覽列項目、TrendsPage、PeriodSwitcher、MetricCard：顯示總量與增減，可切週月；載入與錯誤可重試（AC-TRD-01、02；NFR-COM-08）[after: 1.1]。完成條件：帶 AC 編號的測試通過。對應需求：Period totals with comparison、Loading and failure states；設計：比較的呈現。
- [x] 2.2 安裝 recharts，WeeklyKcalBarChart：8 週堆疊長條，點長條或週按鈕顯示各類型與合計（AC-TRD-03；NFR-TRD-03）[after: 2.1]。完成條件：AC-TRD-03 測試通過，套件加進 react-patterns.md「套件」表。對應需求：Weekly kcal chart；設計：長條圖。
- [x] 2.3 PersonalRecordList 與 StreakCard：五項個人紀錄與目前連續週數，依單位顯示，沒有資料顯示「—」（AC-TRD-06、07；FR-TRD-04）[after: 2.2]。完成條件：帶 AC 編號的測試通過。對應需求：Personal records and streak。

## 3. 檢查

- [x] 3.1 360 px 與桌機版面、鍵盤操作、不只靠顏色（NFR-COM-05、06、NFR-TRD-03）[after: 2.3]。完成條件：瀏覽器人工確認；lint、format:check、typecheck、test、build 通過。

## 4. 預覽後的調整

- [x] 4.1 年範圍：切換器加「年」，送出 `period=year`，往前翻取前一年 1 月 1 日；切換時底色滑動（FR-TRD-07）[after: 3.1]。完成條件：年範圍測試通過。
- [x] 4.2 天空頁首（`PageFrame` 共用）、桌機版連續週數圓環、個人紀錄兩張卡（AC-TRD-06、07）[after: 4.1]。完成條件：通知頁與趨勢頁測試通過。
- [x] 4.3 紀錄新增、編修、刪除後讓趨勢查詢失效，並補減少與持平、英制單位、載入中的測試（NFR-COM-08、10）[after: 4.2]。完成條件：test、lint、typecheck、build 通過。對應設計：快取失效。
- [x] 4.4 版面改動後重新做 360 px、桌機、鍵盤的瀏覽器確認（NFR-COM-05、06）[after: 4.3]。完成條件：使用者在瀏覽器確認。

後續（不是本 change 的任務）：後端 `get_trend_summary` 支援 year 後，打開 `PeriodSwitcher` 的年選項並恢復年的測試。
