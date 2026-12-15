## MODIFIED Requirements

### Requirement: Trend endpoints return period totals, weekly kcal and personal records

The trend read functions SHALL return, for a week, a month or a year, total kcal, moving time, distance per activity type, activity count and active days, together with the previous period (last week, last month, last year) (FR-TRD-01, FR-TRD-02); kcal per week stacked by activity type (FR-TRD-03); and personal records including longest distance, longest duration, largest ascent, fastest 5 km run, and current and longest streak of weeks meeting the weekly goal (FR-TRD-04, FR-TRD-06). Weeks SHALL start on Monday and a year SHALL run from 1 January to 31 December, both by `local_date` (NFR-TRD-02). When the requested period contains today in the user's time zone, the current totals SHALL cover the period start through today and the previous totals SHALL cover the previous period start through the same day of the previous period, or through the previous period's last day when that day does not exist; a period that has ended SHALL be compared whole against the whole previous period. The returned `from` and `to` SHALL be the dates actually summed. Hidden and deleted records SHALL be excluded. The create and import endpoints SHALL report which personal records the new record broke (FR-TRD-05).

#### Scenario: AC-TRD-01 this week up to today compares with last week up to the same day

- **WHEN** today is Wednesday, 3 records exist from this Monday to today, 2 records from last Monday to last Wednesday and 1 record from last Thursday to last Sunday, and the weekly trend is requested
- **THEN** the response contains this Monday to today's totals (3 records) and last Monday to last Wednesday's totals (2 records); the record after last Wednesday is not compared

##### Example: week ranges on a Wednesday

- **GIVEN** today is 2026-12-09 (Wednesday)
- **WHEN** the ranges for period week and anchorDate 2026-12-09 are computed
- **THEN** current is 2026-12-07 to 2026-12-09 and previous is 2026-11-30 to 2026-12-02

#### Scenario: AC-TRD-02 this month up to today compares with last month up to the same day

- **WHEN** today is 12/13 and the trend is requested for the month period
- **THEN** every metric is computed from 12/1 to 12/13 and compared with 11/1 to 11/13

##### Example: period ranges by today

| Period | anchorDate | today | current | previous | Notes |
| ------ | ---------- | ----- | ------- | -------- | ----- |
| month | 2026-12-13 | 2026-12-13 | 2026-12-01–2026-12-13 | 2026-11-01–2026-11-13 | in progress |
| month | 2027-03-31 | 2027-03-31 | 2027-03-01–2027-03-31 | 2027-02-01–2027-02-28 | no 2/31, capped at 2/28 |
| year | 2028-02-29 | 2028-02-29 | 2028-01-01–2028-02-29 | 2027-01-01–2027-02-28 | no 2027-02-29 |
| month | 2026-11-18 | 2026-12-13 | 2026-11-01–2026-11-30 | 2026-10-01–2026-10-31 | ended, whole vs whole |
| year | 2025-06-15 | 2026-12-13 | 2025-01-01–2025-12-31 | 2024-01-01–2024-12-31 | ended, whole vs whole |

#### Scenario: AC-TRD-11 this year up to today compares with last year up to the same day

- **WHEN** the trend is requested for the year period
- **THEN** every metric is computed from 1 January this year to today and compared with 1 January last year to the same day last year

##### Example: year ranges on 12/13

- **GIVEN** today is 2026-12-13
- **WHEN** the ranges for period year and anchorDate 2026-12-13 are computed
- **THEN** current is 2026-01-01 to 2026-12-13 and previous is 2025-01-01 to 2025-12-13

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
