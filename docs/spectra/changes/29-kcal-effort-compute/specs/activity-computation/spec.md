## Purpose

Computes the calories and the backend-only effort of one activity from its track or manual input and a versioned ParamSet, applies the daily soft cap, and recomputes records with the parameter version and body weight of their existing snapshot, so every result can be reproduced.

## ADDED Requirements

### Requirement: Activities are split into 60-second segments with a status

The system SHALL split the computed time range of an activity into segments of the ParamSet `segmentSec` (60 seconds), the last segment of each range taking its actual shorter length. The system SHALL mark a segment `over_speed` when its average speed exceeds the activity type's speed limit (walk 9, run 25, ride 60 km/h), `idle` when its average speed is below the idle threshold (1.5 km/h), and `counted` otherwise. Over-speed and idle segments SHALL contribute no calories and no effort (FR-KCAL-03, FR-REC-05).

#### Scenario: AC-KCAL-05 a 40-minute run with 10 minutes of over-speed segments counts only 30 minutes

- **WHEN** calories are computed for a 40-minute run that contains 10 minutes of over-speed segments
- **THEN** only the remaining 30 minutes are counted

##### Example: run track at 8 km/h with a 10-minute stretch at 80 km/h, 60 kg

| Part | Minutes | Status | MET | Calories |
| ---- | ------- | ------ | --- | -------- |
| 8 km/h | 30 | counted | 8.0 | 240 |
| 80 km/h | 10 | over_speed | — | 0 |
| Total | 40 | | | 240 |

##### Example: limits are exclusive; manual records follow the same rules

| Type | Source | Segment speed (km/h) | Status |
| ---- | ------ | -------------------- | ------ |
| run | gpx | 25.0 | counted |
| run | gpx | 25.01 | over_speed |
| walk | gpx | 1.5 | counted |
| walk | gpx | 1.49 | idle |
| run | manual (30 minutes, 15 km) | 30.0 | over_speed, 0 kcal |

### Requirement: Calories use the MET of the speed band and the snapshot weight

The system SHALL compute each counted segment's calories as MET × body weight (kg) × hours and sum them for the activity (FR-KCAL-01). The MET SHALL be selected by activity type and the segment's average speed in km/h, where a band includes its lower bound and excludes its upper bound (FR-KCAL-02). The weight used SHALL be stored in the snapshot as `weightKgUsed` (FR-KCAL-05). Internal values SHALL keep decimals (NFR-KCAL-02), and unit tests SHALL cover the boundary values of every speed band (NFR-KCAL-03).

#### Scenario: AC-KCAL-01 60 kg brisk walk at 5.5 km/h for 30 minutes is 129 kcal

- **WHEN** a user weighing 60 kg adds a 30-minute walk at 5.5 km/h
- **THEN** the calories are 129 kcal

#### Scenario: AC-KCAL-02 60 kg run at 8 km/h for 30 minutes is 240 kcal

- **WHEN** a user weighing 60 kg adds a 30-minute run at 8 km/h
- **THEN** the calories are 240 kcal

#### Scenario: AC-KCAL-03 segment at exactly 5.0 km/h uses MET 4.3

- **WHEN** calories are computed for a walk that contains a segment averaging exactly 5.0 km/h
- **THEN** that segment is computed with MET 4.3

##### Example: band boundaries in ParamSet 2026-12-03.1

| Type | Segment speed (km/h) | MET | Coefficient |
| ---- | -------------------- | --- | ----------- |
| walk | 4.99 | 3.0 | 1.0 |
| walk | 5.0 | 4.3 | 1.3 |
| run | 8.99 | 8.0 | 2.0 |
| run | 9.0 | 9.8 | 2.6 |
| run | 11.99 | 9.8 | 2.6 |
| run | 12.0 | 11.5 | 3.0 |
| ride | 15.99 | 4.0 | 1.1 |
| ride | 16.0 | 6.8 | 1.9 |
| ride | 21.99 | 6.8 | 1.9 |
| ride | 22.0 | 10.0 | 2.6 |

### Requirement: Snapshots store a calorie breakdown per speed band

Each snapshot SHALL store a calorie breakdown with one row per speed band that has time in it, each row holding the band's lower and upper speed bounds, its MET, the seconds spent in it and its calories, so the detail page can show the minutes, MET, weight and total of each speed band (FR-KCAL-07). The breakdown SHALL be returned in the record detail API's snapshot. The rows' calories SHALL add up to the record's calories within 1 kcal (NFR-KCAL-02).

#### Scenario: AC-KCAL-07 breakdown rows add up to the listed calories within 1 kcal

- **WHEN** the calorie breakdown of any computed record is opened
- **THEN** the sum of the rows equals the calories shown in the list, with a difference of no more than 1 kcal

##### Example: 60 kg walk with 20 minutes at 4 km/h and 10 minutes at 5.5 km/h

| minKmh | maxKmh | met | durationSec | kcal |
| ------ | ------ | --- | ----------- | ---- |
| 0 | 5 | 3.0 | 1200 | 60.0 |
| 5 | null | 4.3 | 600 | 43.0 |

Record calories: 103.0

### Requirement: Manual records without distance use the lowest speed band

When a manual record has no distance, the system SHALL compute every segment with the MET and intensity coefficient of the activity type's lowest speed band (FR-KCAL-04).

#### Scenario: AC-KCAL-04 70 kg manual 40-minute walk without distance is 140 kcal

- **WHEN** a user weighing 70 kg manually adds a 40-minute walk without a distance
- **THEN** the calories are 140 kcal

### Requirement: Effort is minutes times the intensity coefficient plus an ascent bonus

The system SHALL compute each counted segment's effort as minutes × the intensity coefficient of its speed band (FR-EFF-01), and SHALL add an ascent bonus of 1 per full 10 meters of the activity's ascent, rounded down (FR-EFF-02). Effort SHALL be stored only in the backend and SHALL NOT appear in any frontend API response (FR-EFF-05). The same input and ParamSet version SHALL produce exactly the same result (NFR-EFF-01).

#### Scenario: AC-EFF-01 run at 8 km/h for 30 minutes with no ascent has effortFinal 60

- **WHEN** the user has no other record that day and adds a 30-minute run at 8 km/h with no ascent
- **THEN** effortFinal is 60

#### Scenario: AC-EFF-02 a record with 55 meters of ascent has ascentBonus 5

- **WHEN** the user has no other record that day and adds a record with 55 meters of accumulated ascent
- **THEN** ascentBonus is 5

#### Scenario: AC-EFF-05 frontend APIs return no effort fields

- **WHEN** any record exists and the get-record, list and trend APIs are called
- **THEN** the responses contain no effort-related field

### Requirement: Daily effort above 150 counts half

The system SHALL accumulate effort per local day in start-time order and SHALL count only half of the part of a record's raw effort that is above 150 for the day (FR-EFF-03). Unit tests SHALL cover the soft cap crossing 150 (NFR-EFF-03).

#### Scenario: AC-EFF-03 day at 140 plus a raw effort of 30 gives effortFinal 20

- **WHEN** the day has already accumulated 140 and a record with raw effort 30 is added
- **THEN** effortFinal is 20 (10 + 20 ÷ 2)

##### Example: soft cap boundaries

| dailyEffortBefore | effortRaw | effortFinal |
| ----------------- | --------- | ----------- |
| 0 | 150 | 150 |
| 120 | 30 | 30 |
| 140 | 30 | 20 |
| 150 | 30 | 15 |
| 200 | 30 | 15 |

### Requirement: Recomputation keeps the snapshot's parameter version and weight

When a record is recomputed, the new snapshot SHALL use the ParamSet version and the body weight of the record's current snapshot; only a record computed for the first time SHALL use the latest ParamSet version and the profile's current weight (FR-KCAL-05, FR-KCAL-06). When an earlier record of the same day is edited, hidden, unhidden, deleted or restored, the later records of that day SHALL be recomputed in start-time order and receive a new snapshot with reason `recompute`; a record being hidden is itself not recomputed (FR-EFF-04). Recomputing all records of one day SHALL take no more than 1 second (NFR-EFF-02).

#### Scenario: AC-KCAL-06 recomputation keeps the 60 kg snapshot weight after the profile changed to 65 kg

- **WHEN** an old record computed with 60 kg has its activity type changed after the current weight was updated to 65 kg, triggering recomputation
- **THEN** the recomputation still uses 60 kg

#### Scenario: AC-KCAL-08 recomputation keeps parameter version 1 while new records use version 2

- **WHEN** a run computed with parameter version 1 is changed to a walk after the parameters were updated to version 2, triggering recomputation
- **THEN** the new snapshot's parameter version is still version 1, and records added afterwards use version 2

#### Scenario: AC-EFF-04 deleting the earlier record recomputes the later one

- **WHEN** the day has two records and the earlier one is deleted
- **THEN** the second record's effortFinal is recomputed and a new snapshot with reason recompute is created

#### Scenario: AC-EFF-06 unhiding the earlier record recomputes the later one

- **WHEN** the day has two records, the earlier one is hidden, and the earlier one is unhidden
- **THEN** the second record's effortFinal is recomputed and a new snapshot with reason recompute is created

### Requirement: Paused periods produce no segments

The computation SHALL accept the paused periods of a record and SHALL exclude them from the computed time range, so a paused period produces no segment, no calories and no effort. The distance between the last point before a pause and the first point after it SHALL NOT be counted (FR-REC-17).

#### Scenario: AC-REC-19 two paused periods are excluded from segments and distance

- **WHEN** a 40-minute web GPS walk is paused twice for 5 minutes each, and the user walks 200 meters during the pauses
- **THEN** no segment overlaps either paused period, the segments cover 30 minutes, and the distance does not include the 200 meters walked while paused

### Requirement: GPS signal gaps are computed at the lowest speed band

For web GPS tracks, the system SHALL mark as `signal_lost` the time where no location point exists for 30 seconds or more, or where the points' horizontal accuracy is worse than 50 meters; both thresholds SHALL be stored in the ParamSet. Signal-lost segments SHALL count no distance, and their calories and effort SHALL be computed with the activity type's lowest speed band (FR-REC-18, FR-KCAL-08, FR-EFF-07).

#### Scenario: AC-REC-21 a 2-minute gap is signal_lost and a 25-second gap is not

- **WHEN** a 60 kg user's web GPS run has one stretch of 2 minutes and another of 25 seconds without a location point
- **THEN** the 2-minute stretch is `signal_lost` with no distance and its calories use MET 8.0, and the 25-second stretch is not marked

#### Scenario: AC-REC-22 three minutes of points with 80 m accuracy are signal_lost

- **WHEN** a web GPS track has 3 consecutive minutes of points with a horizontal accuracy of 80 meters
- **THEN** that stretch is `signal_lost` with no distance

#### Scenario: AC-KCAL-09 a 10-minute signal_lost stretch of a 60 kg run is 80 kcal

- **WHEN** a 60 kg user's web GPS run contains a 10-minute `signal_lost` stretch
- **THEN** those 10 minutes are computed at MET 8.0, giving 80 kcal that are included in the record's calories

#### Scenario: AC-EFF-07 a 10-minute signal_lost stretch of a run adds effort 20

- **WHEN** a web GPS run contains a 10-minute `signal_lost` stretch
- **THEN** those 10 minutes are computed at coefficient 2.0, adding effort 20 to effortFromSegments

##### Example: signal-lost thresholds with gapSec 30 and hAccM 50

| Track condition | Result |
| --------------- | ------ |
| Next point arrives 29 seconds later | no signal_lost |
| Next point arrives 30 seconds later | the 30 seconds are signal_lost |
| Points with hAccM 50 | used normally |
| Points with hAccM 51 for 2 minutes | treated as missing; the 2 minutes plus the surrounding gap are signal_lost |
