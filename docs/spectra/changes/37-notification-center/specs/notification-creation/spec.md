## Purpose

Give backend features one way to create notifications that respects user settings.

## ADDED Requirements

### Requirement: Shared notification creation

The system SHALL provide one backend function that creates notifications according to the user's type and channel preferences and creates at most one notification of the same type within 24 hours, except account security. (FR-NOTI-04, FR-NOTI-07)

#### Scenario: AC-NOTI-04 weekly summary with email turned off

- **WHEN** weekly summary has in-app on and email off and a weekly summary is created
- **THEN** its channels contain in-app only

### Requirement: Quiet hours delay

The system SHALL delay a weekly summary that falls within the user's quiet hours until they end, in the user's time zone. (FR-NOTI-05)

#### Scenario: AC-NOTI-07 summary scheduled inside quiet hours

- **WHEN** quiet hours are 22:00-08:00 and a weekly summary is scheduled at 07:00
- **THEN** it is delayed to 08:00
