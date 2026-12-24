## MODIFIED Requirements

### Requirement: Profile endpoints read and update the signed-in user's profile

The profile endpoints SHALL return and update nickname, gender, height, weight, timezone, unit system, default activity type, the optional daily goal minutes `dailyGoalMinutes` and the weekly goal `weeklyGoalCount` (FR-PROF-01, FR-PROF-03..08), SHALL reject a weight outside 20–200 kg or a height outside 100–250 cm with error code invalid_request and leave the profile unchanged, and SHALL leave existing records' kcal unchanged when the weight changes (FR-PROF-02). The daily goal SHALL accept only whole minutes from 5 to 180 that are multiples of 5 or null to cancel it; the weekly goal SHALL accept only whole numbers from 1 to 7; any other value SHALL be rejected with error code invalid_request leaving the profile unchanged. Every saved goal change SHALL be recorded with its effective date: when the user has no earlier change of that goal it takes effect in the current period (today in the user's time zone for the daily goal, this week's Monday for the weekly goal), otherwise in the next period (tomorrow, next Monday); a later save before the effective date SHALL replace the pending value (FR-PROF-06..08). The profile response SHALL return `dailyGoalMinutes` and `weeklyGoalCount` as the values in effect today and this week — no daily goal and a weekly goal of 1 when no change exists — and SHALL return `pendingDailyGoal` and `pendingWeeklyGoal` with the new value and its effective date when a saved change has not yet taken effect, otherwise null. The profile SHALL NOT contain an avatar or a birth year, and the avatar endpoints SHALL NOT exist.

#### Scenario: AC-PROF-01 a new nickname is returned at once

- **WHEN** the nickname is changed to 小明
- **THEN** the update response and the next profile read both return 小明

#### Scenario: AC-PROF-02 a weight change affects only later records

- **WHEN** the weight is changed from 60 kg to 65 kg after a run was recorded, and an identical run is then created
- **THEN** the new run's snapshot uses 65 kg and the earlier run's kcal is unchanged

#### Scenario: AC-PROF-03 a weight of 0 or 500 or a height of 300 is rejected

- **WHEN** the profile is updated with a weight of 0, and separately 500, and separately with a height of 300
- **THEN** all return error code invalid_request and the weight and height are unchanged

#### Scenario: AC-PROF-06 the first daily goal takes effect today

- **WHEN** a newly registered user reads the profile, then sets the daily goal to 30 minutes
- **THEN** the first read returns dailyGoalMinutes null, and the update returns dailyGoalMinutes 30 with pendingDailyGoal null

#### Scenario: AC-PROF-05 a later daily goal change takes effect tomorrow

- **GIVEN** the user has a daily goal of 30 minutes that is not their first setting
- **WHEN** the daily goal is changed to 45 minutes
- **THEN** the response returns dailyGoalMinutes 30 and pendingDailyGoal with minutes 45 effective from tomorrow

##### Example: change on 2026-12-18 in Asia/Taipei

- **GIVEN** daily goal changes (2026-12-10, 30) exist and today is 2026-12-18 in Asia/Taipei
- **WHEN** the daily goal is updated to 45
- **THEN** the changes are (2026-12-10, 30) and (2026-12-19, 45); the response has dailyGoalMinutes 30 and pendingDailyGoal { minutes: 45, effectiveFrom: "2026-12-19" }

#### Scenario: AC-PROF-10 cancelling the daily goal takes effect tomorrow

- **GIVEN** the user has a daily goal of 30 minutes
- **WHEN** the daily goal is updated with null
- **THEN** the response returns dailyGoalMinutes 30 and pendingDailyGoal with minutes null effective from tomorrow

#### Scenario: AC-PROF-11 a second save before the effective date replaces the pending value

- **GIVEN** the daily goal is 30 minutes with 45 minutes pending from tomorrow
- **WHEN** the daily goal is updated to 60
- **THEN** only one pending change remains, with minutes 60 effective from tomorrow

#### Scenario: AC-PROF-12 setting the daily goal again after cancelling takes effect tomorrow

- **GIVEN** the user once set 30 minutes and the cancellation has taken effect
- **WHEN** the daily goal is updated to 20
- **THEN** the response returns dailyGoalMinutes null and pendingDailyGoal with minutes 20 effective from tomorrow

#### Scenario: AC-PROF-07 a new user's weekly goal is 1

- **WHEN** a newly registered user reads the profile
- **THEN** weeklyGoalCount is 1 and pendingWeeklyGoal is null

#### Scenario: AC-PROF-08 the first weekly goal change takes effect this week

- **GIVEN** a newly registered user whose weekly goal is the default 1
- **WHEN** the weekly goal is updated to 3
- **THEN** the response returns weeklyGoalCount 3 and pendingWeeklyGoal null, and a weekly goal change (this Monday, 3) is recorded

#### Scenario: AC-PROF-09 a later weekly goal change takes effect next Monday

- **GIVEN** the weekly goal was changed once and is 3
- **WHEN** the weekly goal is updated to 5
- **THEN** the response returns weeklyGoalCount 3 and pendingWeeklyGoal with count 5 effective from next Monday

##### Example: change on Friday 2026-12-18 in Asia/Taipei

- **GIVEN** weekly goal changes (2026-12-07, 3) exist and today is 2026-12-18
- **WHEN** the weekly goal is updated to 5
- **THEN** the changes are (2026-12-07, 3) and (2026-12-21, 5)

#### Scenario: invalid goal values are rejected

- **WHEN** the daily goal is updated with 0, 32 or 185, or the weekly goal with 0, 8 or 2.5
- **THEN** each returns error code invalid_request and no goal or goal change is altered

### Requirement: Trend endpoints return period totals, weekly kcal and personal records

The trend read functions SHALL return, for a week, a month or a year, total kcal, moving time, distance per activity type, activity count and active days, together with the previous period (last week, last month, last year) (FR-TRD-01, FR-TRD-02); kcal per week stacked by activity type (FR-TRD-03); and personal records including longest distance, longest duration, largest ascent, fastest 5 km run, and current and longest streak of weeks meeting the weekly goal (FR-TRD-04, FR-TRD-06). A week SHALL count toward the streak when the number of distinct `local_date` days with a record in that week is at least the weekly goal in effect for that week, which is the latest weekly goal change effective on or before that week's Monday, or 1 when there is none; this week not yet meeting its goal SHALL NOT break the current streak. Weeks SHALL start on Monday and a year SHALL run from 1 January to 31 December, both by `local_date` (NFR-TRD-02). When the requested period contains today in the user's time zone, the current totals SHALL cover the period start through today and the previous totals SHALL cover the previous period start through the same day of the previous period, or through the previous period's last day when that day does not exist; a period that has ended SHALL be compared whole against the whole previous period. The returned `from` and `to` SHALL be the dates actually summed. Hidden and deleted records SHALL be excluded. The create and import endpoints SHALL report which personal records the new record broke (FR-TRD-05).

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

#### Scenario: AC-TRD-06 four weeks with the default goal count as 4

- **GIVEN** the weekly goal is 1, each of the previous 4 weeks has at least 1 day with a record and this week has none
- **WHEN** the personal records are requested
- **THEN** currentStreakWeeks is 4

#### Scenario: AC-TRD-07 a week without records resets the current streak

- **GIVEN** the weekly goal is 1, 4 consecutive weeks each had records, then last week had none and this week has none
- **WHEN** the personal records are requested
- **THEN** currentStreakWeeks is 0 and longestStreakWeeks is 4

#### Scenario: AC-TRD-10 changing the goal keeps earlier weeks judged by their goal

- **GIVEN** the goal was 3 days for the previous 3 weeks and each of them had 3 days with records
- **WHEN** this week the goal is changed to 4 days and the personal records are requested
- **THEN** currentStreakWeeks is 3

#### Scenario: AC-TRD-12 a week below its goal breaks the streak

- **GIVEN** the weekly goal is 3 days, two weeks before last week each had 3 days with records, last week had records on only 2 days and this week has none
- **WHEN** the personal records are requested
- **THEN** currentStreakWeeks is 0 and longestStreakWeeks is 2

##### Example: several records on one day count once

- **GIVEN** the weekly goal is 3 days and last week had 3 records, all on Monday
- **WHEN** the personal records are requested
- **THEN** last week does not count toward the streak
