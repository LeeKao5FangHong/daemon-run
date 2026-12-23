## Purpose

The home page shows the signed-in user how much they exercised today and how many days they exercised this week against their goals, and links to recording and other features.

## ADDED Requirements

### Requirement: Home greets the user and shows today's exercise against the daily goal (FR-HOME-01..04)

The home page SHALL greet the user by nickname and, when this week has no record, SHALL show 「還沒有運動紀錄，從今天開始吧！」 (FR-HOME-01). Today's exercise minutes SHALL be the sum of the moving time of today's records that are neither hidden nor deleted, with today taken in the user's time zone. When a daily goal is in effect today, the card SHALL be titled 「今日運動目標」 and show 「minutes / goal 分鐘」, a percentage and a progress bar, both minutes and percentage rounded down; once the goal is reached the minutes SHALL read 「已達成」 and the percentage SHALL not exceed 100% (FR-HOME-02). When no daily goal is in effect, the card SHALL be titled 「今日運動時數」 and show only today's minutes (FR-HOME-03). Selecting the card SHALL open the goal section of the settings (FR-HOME-04).

#### Scenario: AC-HOME-01 greeting with no record this week

- **GIVEN** the nickname is 小明 and this week has no record
- **WHEN** the user opens the home page
- **THEN** the greeting contains 小明 and 「還沒有運動紀錄，從今天開始吧！」 is shown

#### Scenario: AC-HOME-02 partial progress rounds down

- **GIVEN** the daily goal is 30 minutes and today has one record with 21 minutes 30 seconds of moving time
- **WHEN** the user opens the home page
- **THEN** 「21 / 30 分鐘」 and 71% are shown

#### Scenario: AC-HOME-03 reaching the goal shows achieved

- **GIVEN** the daily goal is 30 minutes and today has two records of 20 minutes each
- **WHEN** the user opens the home page
- **THEN** 「已達成 / 30 分鐘」 and 100% are shown

#### Scenario: AC-HOME-04 no daily goal shows only today's minutes

- **GIVEN** no daily goal is set and today has one record of 21 minutes
- **WHEN** the user opens the home page
- **THEN** the title is 「今日運動時數」, 21 minutes is shown, and there is no percentage or progress bar

#### Scenario: AC-HOME-05 a hidden record does not count

- **GIVEN** the daily goal is 30 minutes and today's only record of 40 minutes is hidden
- **WHEN** the user opens the home page
- **THEN** 「0 / 30 分鐘」 and 0% are shown

### Requirement: Home shows this week's progress against the weekly goal (FR-HOME-05)

The home page SHALL show 「achieved days / weekly goal 天」 for this week (Monday to Sunday in the user's time zone), where a day is achieved when it has at least one record that is neither hidden nor deleted and the weekly goal is the one in effect this week. It SHALL show one mark per achieved day in date order, holding the mood of that day's last record with a mood or a check mark when none has a mood, followed by empty marks up to the weekly goal; when achieved days exceed the goal every achieved day SHALL still be shown.

#### Scenario: AC-HOME-06 two of three days achieved

- **GIVEN** the weekly goal is 3 days and this week has a record on Monday and on Wednesday, the Wednesday one with mood happy
- **WHEN** the user opens the home page
- **THEN** 「2 / 3 天」 is shown with 3 marks: a check for Monday, happy for Wednesday and one empty mark

#### Scenario: AC-HOME-07 achieved days beyond the goal are all shown

- **GIVEN** the weekly goal is 1 day and this week has records on Monday, Tuesday and Wednesday
- **WHEN** the user opens the home page
- **THEN** 「3 / 1 天」 is shown with 3 achieved marks

### Requirement: Home offers start and shortcuts and handles loading errors (FR-HOME-06, FR-HOME-07)

On phones and tablets the home page SHALL show 「開始運動」 leading to GPS recording; on desktop it SHALL NOT. Shortcuts SHALL lead to 運動紀錄, 紀錄總覽, 徽章成就, 通知設定 and 設定 (FR-HOME-06). While the profile or this week's records load the page SHALL show a loading state, and when loading fails it SHALL show a plain-language message with a retry button and no error code (FR-HOME-07, NFR-COM-08).

#### Scenario: AC-HOME-08 loading the week's records fails and retry recovers

- **GIVEN** reading this week's records fails
- **WHEN** the user opens the home page and then presses retry after the service recovers
- **THEN** a plain-language error and a retry button are shown without an error code, and after the retry the home page is shown
