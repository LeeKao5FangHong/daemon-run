## Purpose

Deliver weekly summary emails through a queue in the `notifications` table, using the Resend sender shared with account security emails. Account security emails are sent at the moment of the action by the `account-security-notification` capability and never go through this queue.

## ADDED Requirements

### Requirement: Weekly summary emails are sent from a queue (FR-NOTI-06, NFR-NOTI-01, NFR-NOTI-03)

The system SHALL treat each `weekly_summary` notification whose `channels` include `email` and whose `sentAt` is empty as pending email. A scheduled job SHALL run every 5 minutes and send every pending email whose `scheduledAt` is empty or not later than the current time, using Resend with sender `noreply@daemon-run.app` and sender name「daemon run」, then record `sentAt`. An email whose send fails SHALL stay pending and be retried by the next run. The system SHALL NOT send the same notification twice; the only accepted exception is an email that was handed to Resend but whose `sentAt` could not be recorded after retries, or whose run was cut off before recording it, which MAY be sent once more when the claim expires after 15 minutes. A notification whose channels are only `in_app` SHALL never be sent by email. The queue SHALL NOT pick up notifications of any other type, including `account_security`, whose email is already sent when the notification is created.

#### Scenario: Pending summary email is sent within one run

- **WHEN** a `weekly_summary` notification with the `email` channel is created
- **THEN** the next run of the job, at most 5 minutes later, sends the email and records `sentAt`

#### Scenario: AC-NOTI-07 delayed summary email is sent when quiet hours end

- **WHEN** quiet hours are 22:00–09:00 and a weekly summary is scheduled at 08:00
- **THEN** the summary is delivered at 09:00, and its email is not sent before 09:00

#### Scenario: Failed send is retried

- **WHEN** Resend returns an error for a pending email
- **THEN** `sentAt` stays empty and the next run tries again

#### Scenario: Account security notifications are not sent again by the queue

- **WHEN** an `account_security` notification with the `email` channel exists and its `sentAt` is empty
- **THEN** the job does not pick it up

### Requirement: Unverified addresses receive no weekly summary email (FR-NOTI-06)

The system SHALL NOT send a weekly summary email to a user whose email address is not verified. Such a summary SHALL still appear in the in-app notification center when its channels include `in_app`.

#### Scenario: Unverified user keeps only the in-app summary

- **WHEN** a user whose email is not verified gets a weekly summary with the `email` channel
- **THEN** no email is sent and the summary appears in the notification center
