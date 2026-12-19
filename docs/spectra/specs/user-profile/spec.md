# user-profile Specification

## Purpose

Let a signed-in user view and edit their profile (nickname, gender, height, weight, timezone) and preferences (unit system, default activity type), so that calories and displayed values follow the user's current settings. The daily exercise goal (FR-PROF-06) is covered by change 124-daily-goal-sheet.

## Requirements

### Requirement: View and edit profile fields (FR-PROF-01)

The system SHALL let a signed-in user view and edit their nickname, gender, height and weight in the profile section of the settings. Gender SHALL be one of male, female or undisclosed. Height SHALL be between 100 and 250 cm and weight SHALL be between 20 and 200 kg. The nickname MUST NOT be blank. The system SHALL NOT save the form while any field is invalid.

#### Scenario: AC-PROF-01 nickname change shows in the profile section immediately

- **WHEN** a signed-in user in the profile section of the settings changes the nickname to 「小明」 and saves
- **THEN** the profile section immediately shows 「小明」, and still shows 「小明」 after a reload

#### Scenario: AC-PROF-03 out-of-range weight or height cannot be saved

- **WHEN** the user in the profile section of the settings enters weight 0 or 500, or height 300
- **THEN** the form shows 「請輸入 20–200 kg」 or 「請輸入 100–250 cm」 and the profile cannot be saved

##### Example: range boundaries

| Field  | Input | Expected                    |
| ------ | ----- | --------------------------- |
| weight | 0     | error 「請輸入 20–200 kg」  |
| weight | 500   | error 「請輸入 20–200 kg」  |
| weight | 20    | valid                       |
| weight | 200   | valid                       |
| height | 300   | error 「請輸入 100–250 cm」 |
| height | 100   | valid                       |
| height | 250   | valid                       |

---
### Requirement: Weight change applies only to later records (FR-PROF-02)

Saving a new weight SHALL update only the user's profile. The frontend MUST NOT request recalculation of existing records when the weight changes; calories of a record use the weight stored in that record's snapshot (FR-KCAL-05).

#### Scenario: AC-PROF-02 new weight used for new records only

- **WHEN** a user with weight 60 kg and one existing run record changes the weight to 65 kg and then adds another run with the same conditions
- **THEN** the new record's calories are calculated with 65 kg and the existing record's calories are unchanged

---
### Requirement: Timezone defaults to the browser and can be changed (FR-PROF-03)

The timezone field SHALL offer IANA timezone names, SHALL preselect the browser's timezone when the profile has no timezone, and SHALL let the user choose a different timezone and save it.

#### Scenario: user changes timezone

- **WHEN** the user selects a different timezone in the profile section of the settings and saves
- **THEN** the profile stores the selected IANA timezone name

---
### Requirement: Default activity type preference (FR-PROF-05)

The personal preferences section of the settings SHALL let the user choose the default activity type from walk, run and ride, and SHALL save it as soon as it is selected.

#### Scenario: user sets default activity type

- **WHEN** the user selects run as the default activity type and saves
- **THEN** the profile stores run as the default activity type

---
### Requirement: Saved changes reflect within one second (NFR-PROF-01)

After a successful save, every screen that shows profile or preference values SHALL show the saved values within 1 second, without a page reload.

#### Scenario: saved values reflect without reload

- **WHEN** the user saves the profile or preferences successfully
- **THEN** the saved values appear in the settings sections within 1 second
