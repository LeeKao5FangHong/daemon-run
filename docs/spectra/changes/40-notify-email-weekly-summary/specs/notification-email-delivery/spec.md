## Purpose

Deliver notifications whose channels include email through Resend from the `daemon-run.app` domain, and send account security emails when the password changes or account deletion is requested.

## ADDED Requirements

### Requirement: Email channel notifications are sent from a queue (FR-NOTI-06, NFR-NOTI-01, NFR-NOTI-03)

The system SHALL treat each notification whose `channels` include `email` and whose `sentAt` is empty as pending email. A scheduled job SHALL run every 5 minutes and send every pending email whose `scheduledAt` is empty or not later than the current time, using Resend with sender `noreply@daemon-run.app` and sender name「daemon run」, then record `sentAt`. An email whose send fails SHALL stay pending and be retried by the next run. The system SHALL NOT send the same notification twice. A notification whose channels are only `in_app` SHALL never be sent by email.

#### Scenario: Pending immediate email is sent within one run

- **WHEN** an `account_security` notification with the `email` channel is created
- **THEN** the next run of the job, at most 5 minutes later, sends the email and records `sentAt`

#### Scenario: AC-NOTI-07 delayed summary email is sent when quiet hours end

- **WHEN** quiet hours are 22:00–09:00 and a weekly summary is scheduled at 08:00
- **THEN** the summary is delivered at 09:00, and its email is not sent before 09:00

#### Scenario: Failed send is retried

- **WHEN** Resend returns an error for a pending email
- **THEN** `sentAt` stays empty and the next run tries again

### Requirement: Unverified addresses receive no notification email (FR-NOTI-06)

The system SHALL NOT send a notification email to a user whose email address is not verified. Such a notification SHALL still appear in the in-app notification center when its channels include `in_app`.

#### Scenario: Unverified user keeps only the in-app notification

- **WHEN** a user whose email is not verified gets an account security notification
- **THEN** no email is sent and the notification appears in the notification center

### Requirement: Account security emails (FR-NOTI-06, FR-ACC-02, AC-AUTH-13)

The system SHALL create an `account_security` notification with both `in_app` and `email` channels, which the user cannot turn off and which the weekly summary daily email limit does not apply to, when the password is changed from the settings, when the password is reset with a verification code, and when account deletion is requested. The deletion email SHALL state the date the account will be deleted, 30 days after the request, in the user's timezone. Account security emails SHALL NOT contain an unsubscribe link and SHALL state that they cannot be unsubscribed. A failure to create the notification SHALL NOT fail the password change, password reset or deletion request.

#### Scenario: AC-ACC-03 deletion request sends a notification email

- **WHEN** a signed-in user enters the password and confirms account deletion
- **THEN** the user is signed out and the mailbox receives a notification email

#### Scenario: AC-AUTH-13 password reset sends an account security notification

- **WHEN** the user has entered a correct verification code, then enters and confirms a new password
- **THEN** the old password no longer signs in, the new one does, and the mailbox receives an account security notification

#### Scenario: Password change from the settings sends an account security email

- **WHEN** a signed-in user changes the password with the correct current password
- **THEN** the mailbox receives an account security email that has no unsubscribe link
