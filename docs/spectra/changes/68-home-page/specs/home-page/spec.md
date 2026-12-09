## ADDED Requirements

### Requirement: Daily goal progress

The home page SHALL show today's total against the user's single daily goal (distance, calories, or minutes), excluding hidden and deleted activities, with days based on Asia/Taipei (#68).

#### Scenario: minutes goal

- **WHEN** the daily goal is 30 minutes and today's activities total 21 minutes
- **THEN** the page shows 21 / 30 minutes and 70%

### Requirement: Weekly progress

The weekly count SHALL increase by one for each day of the current Monday-to-Sunday week that meets the daily goal (#68, FR-PROF-06).

#### Scenario: two activities on one achieved day

- **WHEN** one day has two activities that each exceed the daily goal
- **THEN** the weekly count increases by one

### Requirement: Mood on achieved days

An achieved day SHALL show a check mark, replaced by the mood of the last activity with a mood on that day (#68).

#### Scenario: achieved day with mood

- **WHEN** an achieved day has an activity with a happy mood
- **THEN** the happy mood icon is shown instead of the check mark

### Requirement: Entries and states

The home page SHALL offer a start-workout button, placed between the daily goal and the weekly progress, that opens the workout selection page (not built yet; a placeholder is shown). The home page SHALL link to the history list, the record overview, badges, and the mood calendar, and SHALL provide loading, error with retry, and no-record states (NFR-COM-08).

#### Scenario: start workout

- **WHEN** the user activates the start-workout button
- **THEN** the workout selection route opens

#### Scenario: open mood calendar

- **WHEN** the user activates the weekly progress card
- **THEN** the mood calendar route opens
