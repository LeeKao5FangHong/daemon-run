## MODIFIED Requirements

### Requirement: The badge list endpoint returns active badges with the user's earned time

The badge list endpoint SHALL return every active badge with its category, description and condition, the badge's target value and unit, the activity type its rule names (walk, run or ride, or null when the rule names none), the signed-in user's earned time for earned badges, and the user's current progress toward the target, and SHALL filter by name (FR-BADGE-01..03). Progress SHALL be computed from the user's records that are neither hidden nor deleted, and SHALL be null only for a badge the user has no progress row for.

#### Scenario: earned and unearned badges are returned with their earned time

- **WHEN** a user who earned one of two active badges requests the badge list
- **THEN** the earned badge has earnedAt set, the other has earnedAt null, and draft or archived badges are not returned

#### Scenario: AC-BADGE-04 progress comes with its target

- **GIVEN** the user has run 98 km in total and a badge with a 100 km target
- **WHEN** the user requests the badge list
- **THEN** that badge has progress 98, target 100 and unit km

#### Scenario: the rule's activity type is returned

- **GIVEN** 「第一次跑步」 has the rule activity_count 1 with activityType run, and 「第一次紀錄」 has activity_count 1 with no activityType
- **WHEN** the user requests the badge list
- **THEN** 「第一次跑步」 has activityType run and 「第一次紀錄」 has activityType null
