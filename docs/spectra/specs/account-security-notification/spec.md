# account-security-notification Specification

## Purpose

Tells users about account security events (password changes, account deletion requests and sign-ins on unknown devices) in the notification center and by email, and recognises known devices with a long-lived cookie.

## Requirements

### Requirement: Account security events notify the user in app and by email

When the user changes the password, resets the password, requests account deletion, or signs in with a password on a device the account does not know, the system SHALL create one account security notification in the notification center and send one email to the account's address (FR-NOTI-10, FR-AUTH-10, FR-ACC-02). These notifications SHALL NOT be turned off, delayed by quiet hours, or limited to one per 24 hours, and the email SHALL NOT carry an unsubscribe link (FR-NOTI-06). Times in the content SHALL use the user's time zone (NFR-COM-10). A failure to create the notification or send the email SHALL NOT make the triggering action fail.

#### Scenario: AC-NOTI-12 changing the password

- **GIVEN** the user is signed in
- **WHEN** the user changes the password successfully
- **THEN** the mailbox receives a password changed notice and the notification center has one more notification

#### Scenario: AC-ACC-03 requesting account deletion

- **GIVEN** the user is signed in
- **WHEN** the user enters the password and confirms deleting the account
- **THEN** the user is signed out, the screen shows the deletion date, and the mailbox receives a notice

#### Scenario: resetting the password

- **WHEN** the user sets a new password with a valid reset code
- **THEN** the mailbox receives a password changed notice and the notification center has one more notification

#### Scenario: sending fails

- **GIVEN** the email service returns an error
- **WHEN** the user changes the password
- **THEN** the password is changed and the response is successful

---
### Requirement: New devices are recognised by a long-lived device cookie

After a successful password sign-in the system SHALL identify the browser by a long-lived HttpOnly device cookie and store only its hash for the account. A sign-in with a cookie the account knows SHALL NOT notify; a sign-in without the cookie or with an unknown one SHALL notify with the time, browser and operating system, and then remember the device. The first sign-in after verifying the email, and the first sign-in of an account that has no known device yet, SHALL remember the device without notifying (FR-NOTI-10).

#### Scenario: AC-NOTI-09 signing in on a new browser

- **GIVEN** the user has signed in on a phone before and signs in on a computer's browser for the first time
- **WHEN** the user signs in with the password
- **THEN** the mailbox receives a new device notice with the time, browser and operating system, and the notification center has one more notification

#### Scenario: AC-NOTI-10 signing in again on a known browser

- **GIVEN** the user has signed in on this browser before and has signed out
- **WHEN** the user signs in with the password again
- **THEN** no new device notice is sent

#### Scenario: AC-NOTI-11 the first sign-in after verifying the email

- **GIVEN** the user has just finished the first step of registration
- **WHEN** the user opens the verification link and is signed in
- **THEN** no new device notice is sent
