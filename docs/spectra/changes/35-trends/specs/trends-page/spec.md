## Purpose

Show users whether they are progressing: period totals, weekly kcal, personal records and weekly streak.

## ADDED Requirements

### Requirement: Period totals with comparison

The trends page SHALL show total kcal, moving time, distance per activity type, activity count and active days for a week, a month or a year, with the change against the previous period of the same length, using the user's timezone and unit system (FR-TRD-01, FR-TRD-02, FR-TRD-07).

#### Scenario: AC-TRD-01 weekly totals with change

- **WHEN** the user with 3 records this week and 2 last week opens the trends page in week view
- **THEN** the page shows this week's totals and marks the increase or decrease against last week

#### Scenario: AC-TRD-02 switch to month

- **WHEN** the user switches the trends page to month
- **THEN** all metrics are for this month and compared with last month

#### Scenario: FR-TRD-07 switch to year

- **WHEN** the user switches the trends page to year
- **THEN** all metrics are for 1 January to 31 December of this year and compared with last year

### Requirement: Weekly kcal chart

The page SHALL show weekly kcal stacked by activity type, show a selected week's values, and provide a text alternative that does not rely on color (FR-TRD-03, NFR-TRD-03).

#### Scenario: AC-TRD-03 select a week

- **WHEN** the user with records in several weeks selects one week of the chart
- **THEN** the page shows that week's kcal per type and the total

### Requirement: Personal records and streak

The page SHALL list longest distance, longest duration, largest ascent, fastest 5 km run and longest weekly streak, and the current weekly streak (FR-TRD-04, FR-TRD-06).

#### Scenario: AC-TRD-06 current week not finished

- **WHEN** the weekly goal is 3, the previous 4 weeks met it and this week has 1 record, and the user opens the trends page
- **THEN** the current streak shows 4

#### Scenario: AC-TRD-07 missed last week

- **WHEN** the weekly goal is 3, 4 weeks in a row met it and last week had only 2, and the user opens the trends page
- **THEN** the current streak is 0 and the longest streak stays 4

### Requirement: Loading and failure states

The page SHALL show a loading indicator while fetching and an error with retry on failure (NFR-COM-08).

#### Scenario: AC-TRD-01 load failure can be retried

- **WHEN** fetching trend data fails
- **THEN** the page shows an error with a retry action
