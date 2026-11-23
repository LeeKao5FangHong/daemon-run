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
| t                 | timestamp                   | trkpt > time      | record.timestamp                   | CLLocation.timestamp                  |
| lat / lon         | coords.latitude / longitude | trkpt @lat / @lon | position_lat / long（semicircles） | coordinate                            |
| altM              | coords.altitude             | trkpt > ele       | enhanced_altitude                  | altitude                              |
| hAccM / vAccM     | accuracy / altitudeAccuracy | 無                | 無                                 | horizontalAccuracy / verticalAccuracy |
| speedMps          | coords.speed                | 無（推算）        | enhanced_speed                     | speed                                 |
| distanceM（對照） | 無                          | 無                | session.total_distance             | 依類型的 distance 統計                |
| ascentM（對照）   | 無                          | 無                | session.total_ascent               | HKMetadataKeyElevationAscended        |
