## Purpose

Let a user stop weekly summary emails from the email itself without signing in, through a signed one-time link.

## ADDED Requirements

### Requirement: One-time unsubscribe link in weekly summary emails (FR-NOTI-06, NFR-NOTI-04)

Every weekly summary email SHALL contain an unsubscribe link with a random token that is unique to that email. The system SHALL store only a hash of the token, together with the user and the expiry time. A token SHALL be usable once and SHALL expire 30 days after the email is sent. Account security emails SHALL NOT contain an unsubscribe link.

#### Scenario: Each summary email has its own token

- **WHEN** two weekly summary emails are sent to the same user in two different weeks
- **THEN** the two unsubscribe links carry different tokens, and the database holds only their hashes

### Requirement: Unsubscribing without signing in turns off the weekly summary email (FR-NOTI-04, FR-NOTI-06, NFR-NOTI-04, NFR-COM-02)

The system SHALL provide `POST /api/v1/unsubscribe` that accepts the token without a session. For a valid token, the system SHALL turn off the `email` channel of `weekly_summary` in that user's notification settings, keep the `in_app` channel unchanged, mark the token as used, and return the masked email address. For an unknown, used or expired token, the system SHALL return an error and SHALL NOT change any settings. The `/unsubscribe` page SHALL show a processing state, then either the unsubscribed result with the masked address and links to the notification settings and the home page, or the link-expired result.

#### Scenario: AC-NOTI-06 unsubscribing from the email turns off the email channel

- **WHEN** a user who received a weekly summary email and is not signed in clicks the unsubscribe link in the email
- **THEN** the page shows that the user has unsubscribed, and in the settings the email channel of the weekly summary is off

#### Scenario: Used link shows that it has expired

- **WHEN** the same unsubscribe link is opened a second time
- **THEN** the page shows that the link has expired and no setting changes

#### Scenario: Expired link shows that it has expired

- **WHEN** an unsubscribe link is opened more than 30 days after the email was sent
- **THEN** the page shows that the link has expired and no setting changes
