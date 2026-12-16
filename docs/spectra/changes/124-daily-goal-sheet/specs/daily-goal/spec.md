## Purpose

Lets users set a daily exercise goal in minutes and keeps the home page daily card in step with it. Provisional until docs/specs/ defines the goal.

## ADDED Requirements

### Requirement: Set the daily exercise goal in settings (provisional)
The settings page and the settings dialog SHALL have an expandable 「設定目標」 section that shows the current daily goal in minutes in a locked field, or 「未設定」 when none is set. Activating its edit icon SHALL open a bottom sheet where the user changes the goal by 5 minutes between 5 and 180, picks 15, 30, 45 or 60 minutes, clears the goal, and saves it. The requirement is provisional: docs/specs/ does not define a daily goal yet.

#### Scenario: Provisional new user sees no goal
- **WHEN** a user who never set a daily goal expands 「設定目標」
- **THEN** the field shows 「未設定」 and the save button is disabled until the value changes

#### Scenario: Provisional change 30 to 45 minutes
- **GIVEN** the daily goal is 30 minutes
- **WHEN** the user presses the increase button three times and saves
- **THEN** `dailyGoalMinutes` 45 is saved and the field shows 「45 分鐘」

##### Example: step limits

| Current | Action | Result |
| ------- | ------ | ------ |
| 未設定 | increase | 5 |
| 5 | decrease | disabled |
| 180 | increase | disabled |

#### Scenario: Provisional clear the goal
- **GIVEN** the daily goal is 30 minutes
- **WHEN** the user chooses 「取消目標」 and saves
- **THEN** `dailyGoalMinutes` null is saved and the field shows 「未設定」

#### Scenario: Provisional save fails
- **WHEN** saving fails
- **THEN** the message 「儲存失敗，請稍後再試」 is shown and the sheet keeps the chosen value

### Requirement: Open the goal section from the home page (provisional)
The home page daily goal card SHALL be activatable. On a desktop width it SHALL open the settings dialog and, on a narrower width, the settings page at `/profile?section=goal`, with 「設定目標」 expanded and the other sections collapsed.

#### Scenario: Provisional desktop opens the dialog
- **WHEN** the daily goal card is activated on a desktop width
- **THEN** the settings dialog opens with 「設定目標」 expanded

#### Scenario: Provisional narrow width opens the page
- **WHEN** the daily goal card is activated on a narrow width
- **THEN** the app navigates to `/profile?section=goal` and no dialog opens

### Requirement: Home daily goal card follows the goal (provisional)
When a daily goal is set the card SHALL read 「今日運動目標」, show the percentage capped at 100 and a progress bar, and show 「完成量 / 目標」. When the day's goal is reached the left side SHALL read 「已達成」 and the target SHALL stay. When no goal is set and the profile has loaded, the card SHALL read 「今日運動時數」, show only today's minutes aligned right in large type, and SHALL NOT show a target, a percentage or a progress bar. Both states SHALL keep the same card height.

#### Scenario: Provisional goal reached
- **GIVEN** the goal is 30 minutes and 45 minutes are done today
- **WHEN** the home page is shown
- **THEN** the card shows 「已達成 / 30 分鐘」 and 100%

#### Scenario: Provisional goal not reached
- **GIVEN** the goal is 30 minutes and 21 minutes are done today
- **WHEN** the home page is shown
- **THEN** the card shows 「21 / 30 分鐘」 and 70%

#### Scenario: Provisional no goal set
- **GIVEN** the profile has no daily goal and 21 minutes are done today
- **WHEN** the home page is shown
- **THEN** the card title is 「今日運動時數」, it shows 「21 分鐘」 aligned right, and there is no percentage or progress bar

### Requirement: Close the settings dialog from the backdrop (provisional)
The settings dialog SHALL close when the user clicks outside it. A click inside the dialog SHALL NOT close it, and a click on the backdrop of a sheet opened inside it SHALL close only the sheet.

#### Scenario: Provisional backdrop click
- **WHEN** the user clicks outside the settings dialog
- **THEN** the dialog closes
