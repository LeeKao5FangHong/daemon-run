## Purpose

Sends each user a summary of last week's workouts every Monday morning in the notification center and by email, and lets them unsubscribe from the email with one click without signing in.

## ADDED Requirements

### Requirement: Weekly summary is sent on Monday morning when the user worked out last week

From 07:00 on Monday in the user's time zone, the system SHALL create one weekly summary for the previous Monday to Sunday if that week has at least one record that is not hidden or deleted (FR-NOTI-06, FR-NOTI-07, NFR-COM-10). The summary SHALL follow the user's weekly summary settings for being on and for its channels (FR-NOTI-04), and SHALL be delayed to the end of quiet hours, both in app and by email (FR-NOTI-05). It SHALL be sent within one hour after 07:00 or the end of quiet hours (NFR-NOTI-01), and at most once per user per week.

#### Scenario: AC-NOTI-13 a week with workouts

- **GIVEN** the user worked out 4 times last week, the weekly summary is on for in app and email, and there are no quiet hours
- **WHEN** it is 07:00 on Monday
- **THEN** the mailbox receives the weekly summary and the notification center has one more notification, showing last week's count, total distance and workout time

#### Scenario: AC-NOTI-14 a week without workouts

- **GIVEN** the user has no records last week
- **WHEN** it is 07:00 on Monday
- **THEN** no weekly summary is sent

#### Scenario: AC-NOTI-04 email channel turned off

- **GIVEN** the weekly summary is on for in app and email
- **WHEN** the user turns off email and Monday comes
- **THEN** no email is sent and the notification center still receives the summary

#### Scenario: AC-NOTI-07 quiet hours

- **GIVEN** quiet hours are 22:00–08:00 and the weekly summary is due at 07:00
- **WHEN** the summary is sent
- **THEN** it is delayed to 08:00

### Requirement: Weekly summary content is positive and follows the design

The summary SHALL show the week's dates, workout count, total distance and moving time, and a sentence that compares with the week before only where the user improved: at least 0.1 km more distance, or a running pace at least 1 second faster per km. It SHALL list the personal records broken that week, excluding the first record of each kind (FR-TRD-05), and SHALL show the number of consecutive weeks meeting the weekly goal when it is 2 or more. The email SHALL carry a button to the trends page, a one-click unsubscribe link and a link to the notification settings (FR-NOTI-06, NFR-COM-11).

#### Scenario: AC-NOTI-16 a new personal record

- **GIVEN** the user broke the longest distance record last week
- **WHEN** the user receives the weekly summary email
- **THEN** the email lists the new personal record and its distance

#### Scenario: no improvement

- **GIVEN** the user ran less distance at a slower pace than the week before
- **WHEN** the summary is created
- **THEN** the sentence only says how many times the user worked out, without a comparison

### Requirement: One-click unsubscribe works once without signing in

The unsubscribe link in the weekly summary email SHALL work without signing in, SHALL carry a signed token that expires after 30 days, and SHALL work only once (NFR-NOTI-04). Using it SHALL turn off only the email channel of the weekly summary and show which address was unsubscribed with most of it hidden. An expired, used or altered link SHALL show that the link is no longer valid and SHALL NOT change any setting.

#### Scenario: AC-NOTI-06 unsubscribing while signed out

- **GIVEN** the user received a weekly summary email and is not signed in
- **WHEN** the user clicks the unsubscribe link in the email
- **THEN** the page shows the user has unsubscribed, and the email channel of the weekly summary is off in the settings

#### Scenario: AC-NOTI-15 using the link again

- **GIVEN** the user has already unsubscribed with the link
- **WHEN** the user clicks the same link again
- **THEN** the page shows the link is no longer valid and the settings do not change
