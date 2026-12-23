## Purpose

Show a single computed activity record to its owner: basic statistics, how its calories add up, and which segments were left out. It also defines what is shown when the record cannot be opened.

## ADDED Requirements

### Requirement: Detail page shows basic statistics

The detail page SHALL show the activity type, start date and time, time, distance, pace for walk and run or speed for ride, ascent, and kcal of the record (FR-DTL-01, NFR-HIST-02, NFR-COM-10). A value that does not exist SHALL be shown as "—" and SHALL NOT be shown as 0.

#### Scenario: AC-DTL-01 values match the record

- **WHEN** a computed record is opened (「有任一已計算的紀錄」「從列表開啟詳情」)
- **THEN** 「數據與列表一致；熱量明細小計加總等於熱量」: every displayed value is derived from the record returned by the API

##### Example: run and ride

| Type | movingSec | distanceM | avgSpeedMps | ascentM | kcal | Displayed |
| ---- | --------- | --------- | ----------- | ------- | ---- | --------- |
| run | 1920 | 4800 | 2.5 | 35.4 | 257.6 | 0:32:00, 4.80 km, 6'40" /km, 35 m, 258 大卡 |
| ride | 1800 | 9000 | 5 | null | 102 | 0:30:00, 9.00 km, 18.0 km/h, —, 102 大卡 |

### Requirement: Detail page repeats the record title and mood

The detail page SHALL show the title and mood of the record as they appear in the history list, so the detail and the list agree (AC-DTL-01). A record without a mood SHALL show no mood mark.

#### Scenario: title and mood match the list

- **WHEN** a record is opened from the list
- **THEN** its title and mood are the same as on the list card

##### Example: titled record with and without mood

| title | mood | Displayed |
| ----- | ---- | --------- |
| 黃昏的跑步 | happy | 黃昏的跑步 with the happy mood mark |
| 白天的健走 | null | 白天的健走 with no mood mark |

### Requirement: Detail page shows the kcal breakdown

The detail page SHALL show one row per speed band with the band range, minutes, MET and subtotal, together with the weight used and the total kcal (FR-DTL-02, FR-KCAL-07). The frontend SHALL display the subtotals and the total returned by the API and SHALL NOT compute kcal (NFR-KCAL-01). Kcal values SHALL be rounded to integers only for display (NFR-KCAL-02).

#### Scenario: AC-KCAL-07 band subtotals add up to the listed kcal

- **WHEN** the kcal breakdown of a computed record is opened (「任一已計算的紀錄」「開啟詳情的熱量明細」)
- **THEN** 「各區間小計加總等於列表上的熱量，差異不超過 1 大卡」

##### Example: two running bands at 60 kg

- **GIVEN** rows "9 km/h 以下" (1200 s, MET 8.0, 160 kcal) and "9–12 km/h" (600 s, MET 9.8, 97.6 kcal), weight 60 kg, record kcal 257.6
- **WHEN** the detail page is opened
- **THEN** the rows show 20 分鐘 / 160 大卡 and 10 分鐘 / 98 大卡, the weight shows 60 kg, and the total shows 258 大卡

### Requirement: Excluded segments are shown with a reason

Segments whose status is over_speed or idle SHALL be shown in grey with a text reason (FR-DTL-03, NFR-COM-06). The reason for over_speed SHALL name the activity type. The reason for idle SHALL be 「這段沒有移動，未計入」. The section SHALL be absent when every segment is counted.

#### Scenario: AC-DTL-02 over-speed segment in a run

- **WHEN** a record containing an abnormal segment is opened (「紀錄含異常區段」「開啟詳情」)
- **THEN** 「該段灰色顯示，註明「這段速度超過跑步上限，未計入」」

##### Example: one over-speed segment

- **GIVEN** a run that started at time 0 with segment 1 (counted, 0 s to 1200 s) and segment 2 (over_speed, 1200 s to 1320 s)
- **WHEN** the detail page is opened
- **THEN** only segment 2 is listed, in grey, as 0:20:00–0:22:00 with 「這段速度超過跑步上限，未計入」

### Requirement: Unavailable records are reported as not found

When the API responds 404, the detail page SHALL show 「找不到這筆紀錄」 and SHALL NOT reveal whether the record belongs to another user (NFR-COM-02). The request SHALL NOT be retried.

#### Scenario: AC-DTL-04 opening another account's record

- **WHEN** account A opens the URL of a record owned by account B (「以帳號 A 登入」「開啟帳號 B 某筆紀錄的網址」)
- **THEN** 「顯示「找不到這筆紀錄」，API 回應 404」

### Requirement: Loading and failures are communicated

The detail page SHALL show a skeleton when loading takes longer than 300 ms, and SHALL describe a failure in plain language with a retry action and without an error code (NFR-COM-08).

#### Scenario: NFR-COM-08 retry after a failed load

- **WHEN** loading the record fails with an error other than 404 and the user activates 「重試」
- **THEN** the record is requested again and is displayed when that request succeeds
