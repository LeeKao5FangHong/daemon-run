---
id: record-view-history
title: 歷史列表與詳情
module: record-view
covers: [FR-HIST-01..07, FR-DTL-01..06, NFR-HIST-01..02, AC-HIST-01..04, AC-DTL-01..04]
depends_on: [README.md, ../02-activity/README.md, ../02-activity/calories.md, ../04-record-edit/record-edit.md, ../shared/nfr-common.md]
status: draft
---

# 歷史列表與詳情

列表與詳情都以消耗熱量呈現運動量。資料模型見 [03 紀錄查閱](README.md) 與 [02 運動紀錄](../02-activity/README.md)。

## 歷史列表

- 依日期新到舊排列，每筆顯示：日期時間、活動類型、時間、距離、平均配速（跑步、健走）或平均速度（自行車）、消耗熱量。
- 可依活動類型、日期區間篩選；預設不顯示已隱藏的紀錄，可切換顯示。
- 月曆檢視：有運動的日子標記顏色，深淺代表當日消耗熱量。

## 單筆詳情

- 基本數據：時間、距離、配速或速度、爬升、消耗熱量。
- 路線地圖：顯示 GPS 軌跡（手動輸入的紀錄無此項）。
- 分段配速圖與爬升剖面。
- 強度分布：各強度區間的分鐘數。
- 熱量明細：各速度區間的分鐘數、對應 MET、使用的體重與合計。
- 異常與閒置區段：以灰色顯示並說明原因，例如「這段速度超過跑步上限，未計入」。
- 備註與編修紀錄：編輯過的紀錄標示「已編輯」，見 [04 紀錄編修](../04-record-edit/record-edit.md)。

## 功能需求（FR）

| 編號 | 需求 | 範圍 |
| --- | --- | --- |
| FR-HIST-01 | 列表依日期新到舊顯示：日期時間、類型、時間、距離、配速或速度、消耗熱量 | MVP |
| FR-HIST-02 | 每次載入 20 筆，捲到底自動載入下一批 | MVP |
| FR-HIST-03 | 依活動類型篩選 | MVP |
| FR-HIST-04 | 「顯示已隱藏」開關，預設關閉 | MVP |
| FR-HIST-05 | 沒有紀錄時顯示空狀態與「新增紀錄」按鈕 | MVP |
| FR-HIST-06 | 日期區間篩選 | 後續 |
| FR-HIST-07 | 月曆檢視，顏色深淺代表當日熱量 | 後續 |
| FR-DTL-01 | 詳情顯示基本數據：時間、距離、配速或速度、爬升、熱量 | MVP |
| FR-DTL-02 | 顯示熱量明細 | MVP |
| FR-DTL-03 | 異常與閒置區段以灰色顯示並附原因 | MVP |
| FR-DTL-04 | 編輯過的紀錄標示「已編輯」，可展開編修紀錄 | MVP |
| FR-DTL-05 | 從詳情進入編輯、隱藏、刪除 | MVP |
| FR-DTL-06 | 路線地圖、分段配速圖、爬升剖面、強度分布 | 後續 |

## 非功能需求（NFR）

| 編號 | 類別 | 需求 |
| --- | --- | --- |
| NFR-HIST-01 | 效能 | 列表首批與詳情在一般 4G 網路下 p95 小於 1.5 秒顯示 |
| NFR-HIST-02 | 一致性 | 列表與詳情的數值一致 |

**引用的共用非功能需求**（完整內容見 [shared/nfr-common.md](../shared/nfr-common.md)）

| 編號 | 項目 | 本頁補充 |
| --- | --- | --- |
| NFR-COM-01 | 全站 HTTPS | |
| NFR-COM-02 | 只能存取自己的資料 | 驗收見 AC-DTL-04 |
| NFR-COM-03 | 個人資料保護 | |
| NFR-COM-04 | 瀏覽器支援 | |
| NFR-COM-05 | 手機版面 | |
| NFR-COM-06 | 無障礙（WCAG 2.1 AA） | |
| NFR-COM-08 | 載入與錯誤提示 | |
| NFR-COM-09 | 載入速度 | 本頁以 NFR-HIST-01 為準 |
| NFR-COM-10 | 時區與單位顯示 | |
| NFR-COM-11 | 繁體中文介面 | |

## 驗收條件（AC）

| 編號 | 需求 | 前提 | 操作 | 預期結果 |
| --- | --- | --- | --- | --- |
| AC-HIST-01 | FR-HIST-01、02 | 有 25 筆紀錄 | 開啟歷史列表並捲到底 | 先顯示最新 20 筆，捲到底再載入其餘 5 筆 |
| AC-HIST-02 | FR-HIST-03 | 有跑步與健走紀錄 | 篩選「跑步」 | 只顯示跑步紀錄 |
| AC-HIST-03 | FR-HIST-04 | 有一筆紀錄已隱藏 | 開啟列表，再打開「顯示已隱藏」 | 預設不出現；打開後出現並標示為隱藏 |
| AC-HIST-04 | FR-HIST-05 | 新帳號沒有紀錄 | 開啟列表 | 顯示空狀態與「新增紀錄」按鈕 |
| AC-DTL-01 | FR-DTL-01、02 | 有任一已計算的紀錄 | 從列表開啟詳情 | 數據與列表一致；熱量明細小計加總等於熱量 |
| AC-DTL-02 | FR-DTL-03 | 紀錄含異常區段 | 開啟詳情 | 該段灰色顯示，註明「這段速度超過跑步上限，未計入」 |
| AC-DTL-03 | FR-DTL-04 | 紀錄曾由健走改為跑步 | 開啟詳情並展開編修紀錄 | 顯示「已編輯」，可看到改前、改後的類型與修改時間 |
| AC-DTL-04 | NFR-COM-02 | 以帳號 A 登入 | 開啟帳號 B 某筆紀錄的網址 | 顯示「找不到這筆紀錄」，API 回應 404 |

## 元件

| 元件 | 類型 | 用途 |
| --- | --- | --- |
| HistoryPage | 頁面 | 歷史列表 |
| ActivityList / ActivityListItem | 區塊 | 列表與單筆列 |
| ActivityTypeFilter | 共用 | 類型篩選 |
| ShowHiddenToggle | 區塊 | 顯示已隱藏開關 |
| EmptyState | 共用 | 空狀態與行動按鈕 |
| ListSkeleton / ErrorRetry | 共用 | 載入中與載入失敗 |
| ActivityDetailPage | 頁面 | 單筆詳情 |
| StatsSummary | 區塊 | 基本數據 |
| KcalBreakdownTable | 共用 | 熱量明細（與「消耗熱量」共用） |
| SegmentNotes | 區塊 | 異常與閒置區段說明 |
| EditedBadge / EditHistoryPanel | 區塊 | 已編輯標示與編修紀錄 |
| ActivityActionsMenu | 區塊 | 編輯、隱藏、刪除 |
| CalendarView / DateRangeFilter | 區塊 | （後續）月曆與日期篩選 |
| RouteMap / PaceChart / ElevationChart / IntensityChart | 區塊 | （後續）地圖與圖表 |
| useActivities / useActivity | Hook | 分頁查詢列表、讀取單筆 |
