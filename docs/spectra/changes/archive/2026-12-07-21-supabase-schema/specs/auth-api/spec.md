## Purpose

Define the sign-up, sign-in, sign-out, password reset and credential change endpoints under /api/v1/auth and /api/v1/me. The frontend never talks to Supabase Auth directly, so these endpoints own the account rules: generic failure messages, lockout after repeated failures, and re-entering the current password before sensitive changes.

## ADDED Requirements

### Requirement: Sign-up creates the account and its profile and signs the user in

The sign-up endpoint SHALL accept email, password, nickname, weight and timezone in one request, SHALL validate them with the same limits as the form (email format, password at least 8 characters, weight 20–300 kg) (FR-AUTH-01, FR-AUTH-02, FR-AUTH-05), SHALL create the account and its profile, and SHALL sign the user in by setting the session cookies (AC-AUTH-05). An email that already has an account SHALL return error code email_taken and create nothing (FR-AUTH-04).

#### Scenario: AC-AUTH-03 an email that is already registered is reported

- **WHEN** sign-up is submitted with an email that already has an account
- **THEN** the endpoint returns error code email_taken and no second account or profile is created

#### Scenario: AC-AUTH-04 a weight outside 20–300 kg is rejected

- **WHEN** sign-up is submitted without a weight, or with a weight of 500
- **THEN** the endpoint returns error code invalid_request and no account is created

#### Scenario: AC-AUTH-05 completing sign-up creates the account and signs in

- **WHEN** sign-up is submitted with a valid email, password, nickname and weight
- **THEN** the account and its profile exist, the response sets the session cookies, and a following request to the session endpoint returns that user

### Requirement: Sign-in keeps the session in HttpOnly cookies for 30 days and locks after repeated failures

The sign-in endpoint SHALL set the session in HttpOnly, Secure cookies that frontend JavaScript cannot read (NFR-AUTH-04), SHALL keep the user signed in for 30 days (FR-AUTH-06, FR-AUTH-07), SHALL return the same error code invalid_credentials for a wrong password and for an unknown email (NFR-AUTH-02), and SHALL lock the account for 15 minutes after 5 consecutive failures, rejecting even the correct password during the lock with error code account_locked (NFR-AUTH-03).

#### Scenario: AC-AUTH-07 the session survives closing the browser for up to 29 days

- **WHEN** a user signs in with the correct email and password
- **THEN** the response sets HttpOnly and Secure session cookies whose refresh cookie lasts 30 days, and a request carrying those cookies returns the signed-in user

#### Scenario: AC-AUTH-08 a wrong password and an unknown email get the same error

- **WHEN** sign-in is attempted with a wrong password, and separately with an email that has no account
- **THEN** both return HTTP 401 with error code invalid_credentials and identical response bodies

#### Scenario: AC-AUTH-09 the fifth consecutive failure locks the account for 15 minutes

- **WHEN** an account has failed sign-in 4 times in a row, a fifth wrong password is sent, and then the correct password is sent
- **THEN** the correct password returns error code account_locked and no session cookie is set

### Requirement: Sign-out ends the session

The sign-out endpoint SHALL revoke the refresh token and clear the session cookies, so that later requests with the old cookies are rejected (FR-AUTH-08).

#### Scenario: AC-AUTH-10 after sign-out no record can be read

- **WHEN** a signed-in user signs out and then requests the activity list with the cookies held before sign-out
- **THEN** the request returns error code unauthorized and no record

### Requirement: Password reset does not reveal accounts and links expire

The forgot-password endpoint SHALL return the same response whether or not the email has an account, and SHALL hand every request to Supabase Auth, which sends a reset email only to an existing account (FR-AUTH-09, NFR-AUTH-02). The reset link SHALL point to the frontend, SHALL expire after 30 minutes and SHALL be usable once; the reset endpoint SHALL return error code reset_link_invalid for an expired or used link. After a successful reset the old password SHALL stop working and the new one SHALL work.

#### Scenario: AC-AUTH-11 forgot password answers the same for registered and unknown emails

- **WHEN** forgot password is submitted with a registered email, and separately with an unregistered email
- **THEN** both return HTTP 204 with the same body, and both requests are handed to Supabase Auth, which sends the email only to the registered account

#### Scenario: AC-AUTH-12 an expired or used reset link is rejected

- **WHEN** the reset endpoint is called with a token that was already used
- **THEN** it returns error code reset_link_invalid and the password is unchanged

#### Scenario: AC-AUTH-13 the new password replaces the old one

- **WHEN** the reset endpoint is called with a valid token and a new password
- **THEN** sign-in with the old password returns invalid_credentials and sign-in with the new password succeeds

### Requirement: Changing the email or password requires the current password

The change-password and change-email endpoints SHALL require the current password and SHALL return error code invalid_password without changing anything when it is wrong (FR-ACC-01, FR-ACC-02). Changing the password SHALL sign out the user's other sessions (NFR-ACC-02). Changing the email SHALL take effect only after the new email is confirmed, and the old email keeps working until then (FR-ACC-01).

#### Scenario: AC-ACC-01 a wrong current password leaves the password unchanged

- **WHEN** the change-password endpoint is called with a wrong current password
- **THEN** it returns error code invalid_password and sign-in with the original password still succeeds

#### Scenario: AC-ACC-02 the new email takes effect only after confirmation

- **WHEN** the change-email endpoint is called with the correct password and a new email
- **THEN** it returns HTTP 202, and until the new email is confirmed sign-in with the old email still succeeds

#### Scenario: AC-ACC-03 changing the password signs out the other session

- **WHEN** the same account is signed in on two sessions and the password is changed from one of them
- **THEN** the next request from the other session returns error code unauthorized
