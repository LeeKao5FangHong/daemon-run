---
id: import-mapping
title: 匯入來源欄位對應
module: shared
covers: [TrackPoint]
depends_on: [../02-activity/README.md]
status: draft
---

# 匯入來源欄位對應

匯入時一律用自己的演算法從軌跡點重算距離、爬升與區段，裝置總計只作對照，讓不同來源的計算標準一致。TrackPoint 欄位定義見 [02 運動紀錄](../02-activity/README.md)。

| 本模型            | 網頁 GPS                    | GPX               | Garmin FIT                         | Apple HealthKit                       |
| ----------------- | --------------------------- | ----------------- | ---------------------------------- | ------------------------------------- |
| t                 | position.timestamp          | trkpt > time      | record.timestamp                   | CLLocation.timestamp                  |
| lat / lon         | coords.latitude / longitude | trkpt @lat / @lon | position_lat / long（semicircles） | coordinate                            |
| altM              | coords.altitude             | trkpt > ele       | enhanced_altitude                  | altitude                              |
| hAccM / vAccM     | accuracy / altitudeAccuracy | 無                | 無                                 | horizontalAccuracy / verticalAccuracy |
| speedMps          | coords.speed（null 時推算） | 無（推算）        | enhanced_speed                     | speed                                 |
| distanceM（對照） | 無                          | 無                | session.total_distance             | 依類型的 distance 統計                |
| ascentM（對照）   | 無                          | 無                | session.total_ascent               | HKMetadataKeyElevationAscended        |

## 網頁 GPS（web_gps）

GPS 即時紀錄在結束時一次上傳（FR-REC-16），上傳時的小數位數如下（NFR-REC-06），1 小時、每秒 1 點約 190 KB，遠小於 GPS 本身的誤差。

| 本模型        | 小數位數 |
| ------------- | -------- |
| lat / lon     | 7 位     |
| altM          | 1 位     |
| hAccM / vAccM | 1 位     |
| speedMps      | 2 位     |

- 暫停期間不記錄定位點（FR-REC-17）。
- 水平精度差的點照常上傳，由後端判斷是否標為 `signal_lost`（FR-REC-18）。
- 裝置沒有提供高度、精度或速度時，該欄為 null。
