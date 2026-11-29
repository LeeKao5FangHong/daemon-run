---
id: record-view
title: 03 紀錄查閱（模組概述、資料模型、參數）
module: record-view
covers: [DailySummary]
depends_on: [../02-activity/README.md, ../shared/data-conventions.md]
status: draft
---

# 03 紀錄查閱

使用者可以隨時回顧每一筆運動，並看懂自己是否在進步。

## 子頁

- [歷史列表與詳情](history.md)
- [趨勢分析](trends.md)

## 資料模型

**DailySummary**（每日彙總）：可由紀錄重算，存起來是為了快速畫月曆與趨勢圖。不含隱藏與已刪除的紀錄。

| 欄位               | 型別                                | 說明                             |
| ------------------ | ----------------------------------- | -------------------------------- |
| userId + localDate | string + string                     | 複合主鍵                         |
| kcal               | number                              | 當日消耗熱量加總，月曆與趨勢圖用 |
| effortRaw          | number                              | 套上限前加總（後台）             |
| effortCounted      | number                              | 套上限後加總（後台）             |
| activityCount      | number                              |                                  |
| movingSec          | number                              |                                  |
| distanceMByType    | Record<walk \| run \| ride, number> |                                  |

個人紀錄、連續運動週數在 MVP 由查詢即時計算，不另存表。紀錄本體見 [02 運動紀錄](../02-activity/README.md)。

## 參數

| 參數                 | 暫定值                |
| -------------------- | --------------------- |
| 循序漸進提醒門檻     | 比過去 4 週平均多 50% |
| 每週目標次數（預設） | 3 次                  |

## MVP 範圍

| 功能     | MVP                                  | 後續版本                                 |
| -------- | ------------------------------------ | ---------------------------------------- |
| 歷史列表 | 列表、類型篩選                       | 月曆檢視、日期區間篩選                   |
| 單筆詳情 | 基本數據、熱量明細、異常區段         | 路線地圖、分段配速圖、爬升剖面、強度分布 |
| 趨勢分析 | 週／月總量、每週熱量長條圖、個人紀錄 | 配速趨勢、強度分布、文字摘要、年度回顧   |
