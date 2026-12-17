# account-management Specification

## Purpose

Let a signed-in user change their password, request account deletion with a 30-day grace period, and cancel the deletion during that period, and send any device whose session has ended back to the sign-in page.

## Requirements

### Requirement: Change password with the current password (FR-ACC-01, NFR-ACC-01)

The system SHALL let a signed-in user change their password by entering the current password, a new password and the new password again. The new password SHALL follow the registration password rules. The system SHALL NOT change the password when the current password is wrong, and SHALL show an error.

#### Scenario: AC-ACC-01 wrong current password shows an error

- **WHEN** the user on the change password form enters a wrong current password and submits
- **THEN** the form shows an error and the password is not changed

---
### Requirement: Other devices return to sign-in after a password change (FR-ACC-01, NFR-ACC-02)

The system SHALL treat any API response saying the user is not signed in as a signed-out state and SHALL send the user to the sign-in page on their next action.

#### Scenario: AC-ACC-02 other device is sent back to sign-in

- **WHEN** the same account is signed in on a phone and a computer, and the password is changed on the computer
- **THEN** the phone is sent back to the sign-in page on its next action

---
### Requirement: Request account deletion with a 30-day grace period (FR-ACC-02, NFR-ACC-01)

The system SHALL let a signed-in user request account deletion after explaining the 30-day grace period and asking for the password again. After the request succeeds, the system SHALL sign the user out and show the date the account will be deleted.

#### Scenario: AC-ACC-03 confirming deletion signs out and shows the date

- **WHEN** a signed-in user enters the password and confirms account deletion
- **THEN** the user is signed out automatically and sees 「帳號將於某月某日刪除」

##### Example: deletion date in the user timezone

- **GIVEN** the user timezone is Asia/Taipei and the API returns `deletionScheduledAt` 2027-01-10T16:30:00Z
- **WHEN** the deletion request succeeds
- **THEN** the sign-in page shows 「帳號將於 1 月 11 日刪除」

---
### Requirement: Cancel deletion during the grace period (FR-ACC-03)

The system SHALL show a notice with a 「取消刪除」 button while a signed-in account is pending deletion. Cancelling SHALL restore the account.

#### Scenario: AC-ACC-04 cancelling restores the account

- **WHEN** the account is pending deletion, the user signs in and presses 「取消刪除」
- **THEN** the account is restored and all records stay visible as usual
