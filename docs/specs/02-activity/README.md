---
id: activity
title: 02 運動紀錄（模組概述、資料模型、參數）
module: activity
covers: [Activity, TrackPoint, Segment, EffortSnapshot, Tag, ActivityTag]
depends_on: [../shared/data-conventions.md, ../shared/import-mapping.md]
status: draft
---

# 02 運動紀錄

支援健走、跑步、自行車三種活動，每筆紀錄結束後算出消耗熱量（前台顯示）與努力值（只存在後台）。

## 子頁

- [紀錄方式與狀態](recording.md)
- [消耗熱量](calories.md)
- [努力值（後台）](effort.md)

## 資料模型

**Activity**（運動紀錄）

| 欄位                      | 型別                                           | 說明                                                                                                                      |
| ------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| id                        | string（UUID）                                 | web_gps 由手機在開始紀錄時以 `crypto.randomUUID()` 產生；同一個 id 重送時回傳已建立的結果（FR-REC-21）                  |
| userId                    | string                                         |                                                                                                                           |
| type                      | enum：walk / run / ride                        | 可編輯，改後重算                                                                                                          |
| source                    | enum：web_gps / gpx / fit / healthkit / manual | MVP 用 web_gps、gpx、manual                                                                                               |
| status                    | enum：recording / ended / computed             | recording 只存在手機暫存，伺服器不保存紀錄中的資料（FR-REC-16）；未滿 10 分鐘的紀錄不保留                                 |
| endReason                 | enum：manual / idle_auto / max_duration        | idle_auto 時 endedAt 取閒置開始時間，後端驗證不晚於最後一個定位點（FR-REC-19）；max_duration 為到達單筆最長時長（FR-REC-22） |
| startedAt / endedAt       | number（epoch ms, UTC）                        | 裁切後的有效範圍                                                                                                          |
| rawStartedAt / rawEndedAt | number（epoch ms）                             | 原始範圍，供還原裁切                                                                                                      |
| timezone                  | string（IANA）                                 |                                                                                                                           |
| localDate                 | string（YYYY-MM-DD）                           | 依開始時間的當地日期，決定月曆與每日彙總歸屬                                                                              |
| pauses                    | Array<{ from, to }>（epoch ms）                | 暫停時段，沒有暫停為空陣列；不可重疊、須在紀錄範圍內（FR-REC-17）                                                         |
| elapsedSec / movingSec    | number                                         | movingSec 扣掉閒置與暫停                                                                                                  |
| distanceM | number \| null | 手動輸入未填時為 null（FR-REC-01） |
| ascentM / descentM | number \| null | 濾波後累計值（FR-REC-25）；手動輸入不填爬升時為 null，descentM 手動輸入一律為 null |
| avgSpeedMps / maxSpeedMps | number \| null | 平均 = distanceM ÷ movingSec；沒有距離時為 null，手動輸入沒有 maxSpeedMps |
| kcal                      | number                                         | 快取最新快照的熱量，前台核心指標                                                                                          |
| hasTrack                  | boolean                                        | manual 為 false                                                                                                           |
| currentSnapshotId         | string                                         | 指向最新的 EffortSnapshot                                                                                                 |
| effort                    | number                                         | 快取最新快照的努力值；只在後台使用，不回傳前台                                                                            |
| title                     | string                                         | 必填，1–120 字（去掉前後空白後計算）；建立時預先填入[預設標題](#預設標題)，使用者可修改；之後改類型或開始時間不會改動標題 |
| mood                      | enum：happy / neutral / sad \| null            | 開心、普通、難過；選填                                                                                                    |
| note                      | string \| null                                 |                                                                                                                           |
| hidden                    | boolean                                        |                                                                                                                           |
| editedAt                  | number \| null                                 | 有值就顯示「已編輯」                                                                                                      |
| version | number（整數） | 防止同時編修互相覆蓋（NFR-EDIT-02）：建立時為 1，每次寫入加 1；編修、隱藏、刪除、還原都要帶上讀到的值，與目前值不同時不寫入並回傳衝突 |
| deletedAt                 | number \| null                                 | 軟刪除，30 天後永久刪除                                                                                                   |
| createdAt                 | number（epoch ms）                             |                                                                                                                           |

**TrackPoint**（原始軌跡點）

| 欄位          | 型別                  | 說明               |
| ------------- | --------------------- | ------------------ |
| activityId    | string                |                    |
| seq           | number（整數）        | 從 0 起算          |
| t             | number（epoch ms）    |                    |
| lat / lon     | number（float64，度） | WGS84              |
| altM          | number \| null        | 網頁 GPS 可能沒有  |
| hAccM / vAccM | number \| null        | GPX、FIT 沒有      |
| speedMps      | number \| null        | 沒有時由前後點推算 |

裁切不刪除軌跡點，只改 Activity 的 startedAt / endedAt。網頁 GPS 暫停期間不記錄定位點，上傳時的小數位數見 [shared/import-mapping.md](../shared/import-mapping.md)（NFR-REC-06）。每秒一點時，一小時約 3,600 點；原型把整條軌跡存成欄式陣列放進同一份 JSON，正式版再拆表或存成壓縮檔。

**Segment**（計算區段）

| 欄位                              | 型別                              | 說明                                  |
| --------------------------------- | --------------------------------- | ------------------------------------- |
| snapshotId                        | string                            | 區段隨快照重算，每份快照一組          |
| idx                               | number（整數）                    |                                       |
| startT / endT                     | number（epoch ms）                |                                       |
| durationSec / distanceM / ascentM | number                            |                                       |
| avgSpeedMps                       | number                            | 查 MET 與強度係數時換成 km/h          |
| status                            | enum：counted / idle / over_speed / signal_lost | 非 counted 在詳情頁顯示為灰色並附原因；signal_lost 為 GPS 訊號中斷（FR-REC-18），不計距離，熱量與努力值以該活動最低速度區間計算 |
| coef                              | number                            | idle、over_speed 為 0；signal_lost 為該活動最低速度區間的係數 |
| effort                            | number                            | durationSec ÷ 60 × coef               |

**EffortSnapshot**（計算快照：熱量與努力值）：每次初次計算或編修都新增一份，不覆蓋。

| 欄位               | 型別                             | 說明                                           |
| ------------------ | -------------------------------- | ---------------------------------------------- |
| id                 | string（UUID）                   |                                                |
| activityId         | string                           |                                                |
| paramsVersion      | string                           | 對應 ParamSet.version                          |
| reason             | enum：initial / edit / recompute | recompute 用於批次重算，或同日較早紀錄被編修時 |
| computedAt         | number（epoch ms）               |                                                |
| weightKgUsed       | number                           | 計算熱量時使用的體重                           |
| kcal               | number                           | counted 與 signal_lost 區段熱量加總，前台顯示這個值 |
| kcalByMet          | Record<string, number>           | MET → 分鐘數，給熱量明細                       |
| effortFromSegments | number                           | counted 與 signal_lost 區段努力值加總（後台）  |
| ascentBonus        | number                           | 每爬升 10 m +1（後台）                         |
| effortRaw          | number                           | 上面兩項相加（後台）                           |
| dailyEffortBefore  | number                           | 當日在這筆之前已累計，用來重現軟上限（後台）   |
| effortFinal        | number                           | 套用每日軟上限後（後台）                       |
| intensityMinutes   | Record<string, number>           | 強度係數 → 分鐘數，給強度分布圖                |

**Tag**（標籤，使用者自建）

| 欄位      | 型別               | 說明                                                                        |
| --------- | ------------------ | --------------------------------------------------------------------------- |
| id        | string（UUID）     |                                                                             |
| userId    | string             | 只有本人看得到（NFR-COM-02）                                                |
| name      | string             | 1–20 字，去掉前後空白；同一使用者不可重複（不分英文大小寫）；建立後不可修改 |
| createdAt | number（epoch ms） |                                                                             |

**ActivityTag**（紀錄與標籤的對應）：activityId + tagId 為複合主鍵。一筆紀錄的標籤數不設上限；刪除標籤時一併刪除對應，紀錄本身保留。

之後加回遊戲化時，另開獎勵結算表參照 snapshotId，不改這張表。匯入檔案的欄位對應見 [shared/import-mapping.md](../shared/import-mapping.md)；ParamSet 見 [shared/data-conventions.md](../shared/data-conventions.md)。

## 參數

| 參數         | 暫定值                                               |
| ------------ | ---------------------------------------------------- |
| MET 表       | 見 [消耗熱量](calories.md)                           |
| 強度係數表   | 見 [努力值](effort.md)                               |
| 計算區段長度 | 60 秒                                                |
| 爬升加成     | 每 10 m +1 努力值                                    |
| 每日軟上限   | 150 努力值，超出減半                                 |
| 最短保留時間 | 10 分鐘                                              |
| 異常速度上限 | 健走 9、跑步 25、自行車 60 km/h                      |
| 閒置速度門檻 | 1.5 km/h                                             |
| 閒置詢問     | 連續 30 分鐘                                         |
| 自動結束     | 連續 60 分鐘                                         |
| 單筆最長時長 | 12 小時，到達時自動結束                              |
| GPS 中斷門檻 | 連續 30 秒以上沒有定位點                             |
| GPS 精度門檻 | 水平精度差於 50 m                                    |
| 爬升門檻     | GPS 即時紀錄 10 m、GPX 匯入 2 m，高度相對參考高度變化滿這個值才計入爬升、下降 |
| 預設標題時段 | 白天 07:00–15:30、黃昏 15:30–19:00、夜晚 19:00–07:00 |
| 標題長度上限 | 120 字                                               |
| 標籤名稱上限 | 20 字                                                |

## 預設標題

格式為「{時段}的{活動類型}」，例如「白天的跑步」「黃昏的健走」「夜晚的自行車」。時段依紀錄開始時間在紀錄時區（timezone）的當地時間判斷，含下限、不含上限。

- 新增紀錄時，標題欄預先填入預設標題，儲存時存進資料庫。
- 標題必填。輸入框的字可以全部刪掉，這時以預設標題當 placeholder 提示；空白時不能儲存。
- 預設標題只在建立時計算一次；之後修改類型或開始時間，已存的標題不變。

## MVP 範圍

| MVP                                                                  | 後續版本                                                                 |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 手動輸入、GPX 匯入、手機 GPS 即時紀錄（結束時一次上傳）、閒置偵測、標題、心情、標籤、熱量、努力值（後台）、異常區段 | FIT／Apple Health／Google Fit／Strava 匯入、心率區間 |

閒置偵測只有 GPS 即時紀錄才用得到，所以跟著手機 GPS 一起上。GPS 紀錄的耗電目標（NFR-REC-05）實測後調整。

## 待討論

- 匯入資料帶有手錶量測的熱量時，優先採用還是一律自己估算。
- MET 暫定值的查證與是否依爬坡調整。
- 加回遊戲化時，每日軟上限是否同時套用在獎勵結算上。
