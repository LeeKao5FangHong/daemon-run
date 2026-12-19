## Purpose

Show each user who exercised last week a summary of that week every Monday morning in their timezone, in the notification center and, when the user turns it on and the daily email limit allows, by email.

## ADDED Requirements

### Requirement: Weekly summary is created on Monday morning for users who exercised last week (FR-NOTI-06, FR-NOTI-07, NFR-NOTI-01)

A scheduled job SHALL run every hour. For each user whose local time in the profile timezone is Monday 08:00–08:59 at that run, the system SHALL create one `weekly_summary` notification through the shared notification creation function for the previous week, Monday 00:00 to Sunday 24:00 in that timezone, so the user's notification settings and quiet hours apply. The system SHALL NOT create a summary when the user has no visible activity in that week; hidden and deleted activities SHALL NOT count. The job SHALL NOT create a second summary for the same user and week when it runs again. The notification link SHALL be `/trends`.

#### Scenario: User who exercised last week gets a summary on Monday

- **WHEN** the job runs at Monday 08:00 in the user's timezone and the user has 3 activities last week
- **THEN** one `weekly_summary` notification for last week is created

#### Scenario: User who did not exercise last week gets no summary

- **WHEN** the job runs at Monday 08:00 in the user's timezone and the user has no activity last week
- **THEN** no `weekly_summary` notification is created

#### Scenario: Users in other timezones are not summarized at the same run

- **WHEN** the job runs at 00:00 UTC on Monday
- **THEN** a user in Asia/Taipei (Monday 08:00) gets a summary and a user in Europe/London (Monday 00:00) does not

#### Scenario: AC-NOTI-04 email channel off sends no email but keeps the in-app summary

- **WHEN** the weekly summary has both in-app and email turned on, the user turns email off, and the next Monday comes
- **THEN** no email is sent and the in-app notification center still receives the summary

### Requirement: Weekly summary email is off by default (FR-NOTI-04, FR-NOTI-06)

For a user who has never saved a `weekly_summary` setting, the weekly summary SHALL be enabled with only the `in_app` channel. `GET /api/v1/me/notification-prefs` SHALL return this default for `weekly_summary` when the user has no saved value, and the notification settings page SHALL show the in-app channel checked and the email channel unchecked. A saved setting SHALL be kept as saved.

#### Scenario: AC-NOTI-09 user who never saved settings receives the summary only in the app

- **WHEN** a user who never saved notification settings exercised last week and Monday 08:00 comes
- **THEN** the summary appears in the notification center, no email is sent, and in the notification settings the email channel of the weekly summary is unchecked

### Requirement: Weekly summary emails have a daily limit (FR-NOTI-06, NFR-NOTI-01)

The system SHALL create at most 70 weekly summary notifications with the `email` channel in any 24 hours, keeping the rest of the 100-email daily Resend allowance for verification, verification code and account security emails. When building summaries in one run, users SHALL be ordered by the most recent sign-in time, most recent first. A user beyond the limit SHALL receive the summary with only the `in_app` channel for that week, and the notification `channels` SHALL record only `in_app`. The limit SHALL NOT apply to account security emails.

#### Scenario: AC-NOTI-10 users beyond the limit receive only the in-app summary

- **WHEN** 68 weekly summary emails were sent in the last 24 hours and the current batch has 5 users with summary email turned on
- **THEN** the 2 users with the most recent sign-in receive the email, and the other 3 receive only the in-app summary

### Requirement: Weekly summary content (FR-NOTI-06, FR-NOTI-07, NFR-COM-10, NFR-COM-11)

The weekly summary SHALL show, for last week: the number of activities, total kcal, total moving time, the personal records set in that week, and the consecutive active weeks computed as in FR-TRD-06. It SHALL NOT show effort. Text SHALL be Traditional Chinese, and dates SHALL use the user's timezone. The email SHALL contain a link to the trends page and a one-click unsubscribe link.

#### Scenario: Summary shows kcal and not effort

- **WHEN** a weekly summary is built for a week with 3 activities totaling 900 kcal and 150 minutes of moving time
- **THEN** the summary states 3 activities, 900 kcal and 2 hours 30 minutes, and contains no effort value
