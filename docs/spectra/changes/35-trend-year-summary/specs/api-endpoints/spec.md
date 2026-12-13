## MODIFIED Requirements

### Requirement: Trend endpoints return period totals, weekly kcal and personal records

The trend read functions SHALL return, for a week, a month or a year, total kcal, moving time, distance per activity type, activity count and active days, together with the previous period of the same kind (FR-TRD-01, FR-TRD-02, FR-TRD-07); kcal per week stacked by activity type (FR-TRD-03); and personal records including longest distance, longest duration, largest ascent, fastest 5 km run, and current and longest streak of weeks meeting the weekly goal (FR-TRD-04, FR-TRD-06). A year SHALL run from 1 January to 31 December of the anchor date's year by `local_date`, and its previous period SHALL be the whole preceding calendar year. Hidden and deleted records SHALL be excluded. The create and import endpoints SHALL report which personal records the new record broke (FR-TRD-05).

#### Scenario: AC-TRD-01 weekly totals compare with last week

- **WHEN** 3 records exist this week and 2 last week and the weekly trend is requested
- **THEN** the response contains this week's totals and the change from last week

#### Scenario: AC-TRD-02 monthly totals compare with last month

- **WHEN** the trend is requested for the month period
- **THEN** every metric is computed for this month and compared with last month

#### Scenario: FR-TRD-07 yearly totals compare with last year

- **WHEN** the trend is requested for the year period
- **THEN** every metric is computed from 1 January to 31 December of the anchor date's year and compared with the whole previous year

##### Example: year boundaries by local date

| Records (local_date) | anchorDate | current from–to | current count | previous from–to | previous count |
| -------------------- | ---------- | --------------- | ------------- | ---------------- | -------------- |
| 2026-01-01, 2026-12-31, 2025-12-31, 2025-01-01, 2024-12-31 | 2026-06-15 | 2026-01-01–2026-12-31 | 2 | 2025-01-01–2025-12-31 | 2 |

#### Scenario: AC-TRD-03 one week's kcal by type

- **WHEN** records span several weeks and one week's bar is requested
- **THEN** the response contains that week's kcal per activity type and the total

#### Scenario: AC-TRD-04 a 12 km record breaks the 10 km longest distance

- **WHEN** the current longest distance is 10 km and a 12 km record is created
- **THEN** the create response marks the longest distance record as broken and the personal records return 12 km

#### Scenario: AC-TRD-05 hiding the 12 km record falls back to 10 km

- **WHEN** the longest record is 12 km, the second longest is 10 km, and the 12 km record is hidden
- **THEN** the personal records return 10 km as the longest distance

#### Scenario: AC-TRD-06 four completed weeks count as a streak of 4

- **WHEN** the weekly goal is 3, the previous 4 weeks each met it, and this week has 1 record so far
- **THEN** the current streak of weeks is 4

#### Scenario: AC-TRD-07 a missed week resets the current streak

- **WHEN** the weekly goal is 3, 4 consecutive weeks met it, and last week had only 2 records
- **THEN** the current streak is 0 and the longest streak stays 4
