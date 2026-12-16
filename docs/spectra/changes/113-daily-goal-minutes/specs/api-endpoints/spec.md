## MODIFIED Requirements

### Requirement: Profile endpoints read and update the signed-in user's profile

The profile endpoints SHALL return and update nickname, gender, height, weight, timezone, unit system, default activity type and the optional daily goal minutes `dailyGoalMinutes` (FR-PROF-01, FR-PROF-03..06), SHALL reject a weight outside 20–200 kg or a height outside 100–250 cm with error code invalid_request and leave the profile unchanged, and SHALL leave existing records' kcal unchanged when the weight changes (FR-PROF-02). The daily goal SHALL be null until the user sets it, SHALL accept only whole minutes from 5 to 180 that are multiples of 5, SHALL be cleared by an update with null, and any other value SHALL be rejected with error code invalid_request leaving the profile unchanged (FR-PROF-06). The profile response SHALL NOT contain the weekly goal count. The profile SHALL NOT contain an avatar or a birth year, and the avatar endpoints SHALL NOT exist. An update SHALL reject the weekly goal count with error code invalid_request, so the retained weekly goal can no longer be changed through the API and keeps its current value. Until the retained weekly goal is removed in a later change, every time it is set, at character creation or by a direct change in the database, the system SHALL record a weekly goal change whose effective week starts on the Monday of the current week in the user's timezone; several changes within one week SHALL leave only the last one for that week (FR-TRD-06).

#### Scenario: AC-PROF-01 a new nickname is returned at once

- **WHEN** the nickname is changed to 小明
- **THEN** the update response and the next profile read both return 小明

#### Scenario: AC-PROF-02 a weight change affects only later records

- **WHEN** the weight is changed from 60 kg to 65 kg after a run was recorded, and an identical run is then created
- **THEN** the new run's snapshot uses 65 kg and the earlier run's kcal is unchanged

#### Scenario: AC-PROF-03 a weight of 0 or 500 or a height of 300 is rejected

- **WHEN** the profile is updated with a weight of 0, and separately 500, and separately with a height of 300
- **THEN** all return error code invalid_request and the weight and height are unchanged

#### Scenario: AC-PROF-05 changing the daily goal from 30 to 45 minutes is kept

- **WHEN** a user whose daily goal is 30 minutes changes it to 45 minutes
- **THEN** the update response returns dailyGoalMinutes 45 and the next profile read still returns 45

#### Scenario: AC-PROF-06 a new user has no daily goal until one is set

- **WHEN** a newly registered user reads the profile, then sets the daily goal to 30 minutes
- **THEN** the first read returns dailyGoalMinutes null and the update and later reads return 30

#### Scenario: AC-PROF-06 an out-of-range daily goal is rejected and null clears it

- **WHEN** the daily goal is updated with 0, 32 or 185, and afterwards with null
- **THEN** each of 0, 32 and 185 returns error code invalid_request with the goal unchanged, and null clears the goal

##### Example: daily goal update values

| Value sent | Result |
| --- | --- |
| 0 | invalid_request, goal unchanged |
| 32 | invalid_request, goal unchanged |
| 185 | invalid_request, goal unchanged |
| 5 | saved as 5 |
| 180 | saved as 180 |
| null | goal cleared, returned as null |

#### Scenario: the weekly goal count is no longer accepted

- **WHEN** a profile update sends weeklyGoalCount 4
- **THEN** it returns error code invalid_request and the stored weekly goal is unchanged

#### Scenario: Changing the retained weekly goal records the change for this week

- **WHEN** the retained weekly goal of a user is changed from 3 to 4 in the database
- **THEN** a weekly goal change with count 4 and this week's Monday as its effective week is recorded, and the change recorded for earlier weeks still says 3

##### Example: two changes in one week

- **GIVEN** a user in Asia/Taipei whose weekly goal 3 was recorded effective from 2026-11-30
- **WHEN** on 2026-12-08 the goal is changed to 4 and then to 5
- **THEN** the weekly goal changes are (2026-11-30, 3) and (2026-12-07, 5)
