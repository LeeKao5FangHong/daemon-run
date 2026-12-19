# unit-display Specification

## Purpose

Provide shared conversion and formatting so that every screen shows distance, pace, speed, weight and time in the user's unit system and timezone, while stored values stay metric and UTC.

## Requirements

### Requirement: Unit system switch applies site-wide (FR-PROF-04)

The personal preferences section of the settings SHALL let the user switch between metric and imperial units and SHALL save the choice as soon as it is selected. After saving, every screen that uses the shared unit formatting SHALL show values in the selected unit system without a page reload. Switching the unit system MUST NOT change any stored value.

#### Scenario: AC-PROF-04 imperial shows miles and pace per mile

- **WHEN** a user with metric units and a 5 km record switches to imperial and opens the history list
- **THEN** that record shows 3.11 mi, pace is shown with 「/mi」, and the stored database values are unchanged

##### Example: distance conversion

| distanceM | unitSystem | Shown   |
| --------- | ---------- | ------- |
| 5000      | metric     | 5.00 km |
| 5000      | imperial   | 3.11 mi |

---
### Requirement: Display in the user's timezone and units (NFR-COM-10)

Stored times SHALL be UTC epoch milliseconds and stored quantities SHALL be metric. The system SHALL convert to the user's timezone and unit system only when displaying.

#### Scenario: UTC time shown in the user's timezone

- **WHEN** a time stored as UTC epoch milliseconds is displayed for a user whose timezone is Asia/Taipei
- **THEN** the shown date and time are in Asia/Taipei local time

##### Example: UTC to Asia/Taipei

- **GIVEN** a time of 2026-12-06T16:30:00Z stored as epoch milliseconds
- **WHEN** it is displayed for a user with timezone Asia/Taipei
- **THEN** the shown local date is 2026-12-07 and the time is 00:30
