## 1. 資料與格式

- [x] 1.1 依「顯示格式集中在 lib」與「ApiError 與格式函式沿用 #33」在 `src/lib/formatActivity.ts` 補上時間、爬升、速度區間與分鐘數的格式函式，行為符合 design 的「顯示格式」表，沒有資料回傳 null；不改既有函式。完成條件：`formatActivity.test.ts` 新增案例逐列驗證表中例子，並涵蓋 null；既有測試仍通過。（AC-DTL-01、AC-KCAL-07）
- [x] 1.2 依「資料介面與範例資料實作」在 `ActivityApi` 加上 `getActivity`，定義 `ActivityDetail`（以 `ActivitySummary` 擴充）、`KcalBreakdownRow`、`ActivitySegment`，範例實作含一筆有超速與閒置區段的跑步、一筆沒有距離的紀錄，未知 id 丟出 404 `ApiError`；提供 `useActivity` 與 `activityKeys`，404 不重試，其他錯誤重試一次。完成條件：`api.sample.test.ts` 驗證範例跑步的各列小計加總與 `kcal` 相差不超過 1，未知 id 得到 404；`npm run typecheck` 通過。（AC-DTL-01、AC-DTL-04）

## 2. 詳情頁

- [x] 2.1 滿足「Detail page shows basic statistics」：`router.tsx` 的 `/history/:activityId` 改為直接 import `ActivityDetailPage`，頁首標題「紀錄詳情」含返回鈕（有上一頁回上一頁，否則回 `/history`），顯示活動類型、開始日期時間與 `StatsSummary`；沒有資料顯示「—」；文字都在 `zhTW`。完成條件：`ActivityDetailPage.test.tsx` 中以 AC-DTL-01 開頭的測試驗證 spec 範例的跑步與自行車顯示值，並驗證返回鈕。（AC-DTL-01） [after: 1.1, 1.2]
- [x] 2.2 滿足「Detail page shows the kcal breakdown」，依「熱量明細由後端提供完整列」與「元件分工」：`KcalBreakdownTable` 以有表頭的表格列出區間、分鐘、MET、小計，另列體重與合計；數值直接取自 API，不做熱量乘算。完成條件：以 AC-KCAL-07 開頭的測試驗證 spec 範例顯示 160、98、合計 258 大卡與 60 kg，且合計取自紀錄的 `kcal`。（AC-KCAL-07、AC-DTL-01） [after: 2.1]
- [x] 2.3 滿足「Excluded segments are shown with a reason」：`SegmentNotes` 以灰色底加文字列出非 counted 區段的起訖與原因，超速依活動類型替換名稱，全部 counted 時不顯示段落。完成條件：以 AC-DTL-02 開頭的測試驗證跑步超速文字，另測健走、自行車、閒置與無異常區段。（AC-DTL-02） [after: 2.2]
- [x] 2.4 滿足「Unavailable records are reported as not found」：404 顯示「找不到這筆紀錄」與回首頁連結，只請求一次，不顯示任何紀錄內容或擁有者資訊。完成條件：以 AC-DTL-04 開頭的測試驗證文字與呼叫次數 1。（AC-DTL-04） [after: 2.3]
- [x] 2.5 滿足「Loading and failures are communicated」：超過 300 ms 顯示與內容同形狀的骨架；非 404 錯誤顯示一般用語與「重試」，重試成功後顯示紀錄。完成條件：以 NFR-COM-08 開頭的測試驗證骨架、錯誤畫面不含錯誤碼、按重試後出現紀錄。 [after: 2.4]

- [x] 2.6 滿足「Detail page repeats the record title and mood」：頁首顯示紀錄的標題與心情標記（沿用列表的 `MoodMark`），沒有心情時不顯示。完成條件：測試驗證 spec 範例「黃昏的跑步」顯示開心標記、「白天的健走」沒有心情標記。（AC-DTL-01） [after: 2.1]

## 3. 檢查

- [x] 3.1 檢查 NFR-COM-05、06、10、11：在瀏覽器以 360 px 與 1024 px 開啟兩筆範例紀錄，沒有水平捲軸；返回鈕與連結可用鍵盤操作且焦點可見；未計入區段不靠顏色也看得懂；日期時間以瀏覽器時區、數值以公制顯示；元件內沒有寫死的介面文字。完成條件：人工檢查並附截圖。 [after: 2.5, 2.6]
- [x] 3.2 `npm run lint`、`npm run format:check`（排除 `.agents/skills/design-spec/`）、`npm run typecheck`、`npm run test`、`npm run build` 全部通過。（AC-DTL-01、AC-DTL-02、AC-DTL-04、AC-KCAL-07） [after: 3.1]
