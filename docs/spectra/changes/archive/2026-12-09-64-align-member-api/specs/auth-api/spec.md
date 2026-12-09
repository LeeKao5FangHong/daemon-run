## ADDED Requirements

### Requirement: Sign-up step one creates an unverified account and sends a verification email

The sign-up endpoint SHALL accept nickname, email and password only (FR-AUTH-01), SHALL validate the email format and a password of at least 8 characters containing both letters and digits (FR-AUTH-05), SHALL create an account whose email is not yet verified, SHALL keep the nickname with that account until character creation, SHALL send a verification email, and SHALL NOT sign the user in or create a profile (FR-AUTH-03, AC-AUTH-05). An email whose account is already verified SHALL return error code email_taken and change nothing (FR-AUTH-04). An email whose account exists but is not verified SHALL have that account deleted and created again from the new nickname and password, with a new verification email; an unverified account that already has a profile (data created before this change) SHALL instead be treated as registered and return email_taken. A resend endpoint SHALL send the verification email again for an unverified account, SHALL answer HTTP 204 for any email, and SHALL return error code rate_limited when Supabase Auth refuses to send again so soon (FR-AUTH-03).

#### Scenario: AC-AUTH-03 an email that is already registered is reported at step one

- **WHEN** sign-up step one is submitted with an email whose account is verified
- **THEN** the endpoint returns error code email_taken, no account is created, and the existing account's password is unchanged

#### Scenario: AC-AUTH-02 a weak password is rejected

- **WHEN** sign-up step one is submitted with a 7-character password, or with a password of only letters, or with a password of only digits
- **THEN** the endpoint returns error code invalid_request and no account is created

#### Scenario: AC-AUTH-05 step one creates the account and sends the verification email without signing in

- **WHEN** sign-up step one is submitted with a valid nickname, email and password
- **THEN** the endpoint returns HTTP 202, an unverified account exists for that email, one verification email is sent to it, and the response sets no session cookie

#### Scenario: an unverified registration is replaced by a new step one

- **WHEN** sign-up step one is submitted twice with the same email and different passwords, without verifying in between
- **THEN** both return HTTP 202, only one account exists for that email, and it holds the nickname and password from the second submission

### Requirement: The verification link signs the user in and leads to character creation

The verify-email endpoint SHALL accept the token from the verification link, SHALL mark the email verified, SHALL sign the user in by setting the session cookies, and SHALL return the current user with hasProfile false so that the frontend shows the registration success screen (FR-AUTH-03, FR-AUTH-13, AC-AUTH-06). An expired or already used token SHALL return error code verification_link_invalid and set no cookie. The verification link SHALL point to the frontend and SHALL expire after 30 minutes.

#### Scenario: AC-AUTH-06 the verification link signs the user in

- **WHEN** the verify-email endpoint is called with the token from the verification email
- **THEN** the response sets the session cookies and returns the user with emailVerified true and hasProfile false

#### Scenario: a used verification link is rejected

- **WHEN** the verify-email endpoint is called a second time with the same token
- **THEN** it returns error code verification_link_invalid and sets no session cookie

### Requirement: Character creation creates the profile once after the email is verified

The create-profile endpoint SHALL require a signed-in user whose email is verified, SHALL require gender (male, female or undisclosed), height 100–250 cm and weight 20–200 kg, SHALL take the timezone from the request, SHALL use the nickname given at step one, and SHALL create the profile with the default unit system, default activity type walk and weekly goal 3 (FR-AUTH-02, FR-AUTH-05, FR-AUTH-13). A missing or out-of-range field SHALL return error code invalid_request and create nothing. A user who already has a profile SHALL get error code conflict. The current-user responses (session, sign-in, verify-email) SHALL include hasProfile so the frontend can send a verified user without a profile to character creation. Endpoints that need the profile SHALL return error code profile_required until it exists.

#### Scenario: AC-AUTH-04 missing or out-of-range character fields are rejected

- **WHEN** character creation is submitted without a gender, or without a height or weight, or with a height of 300, or with a weight of 500
- **THEN** each returns error code invalid_request and no profile is created

#### Scenario: AC-AUTH-14 completing character creation creates the profile

- **WHEN** a verified user without a profile submits gender, a height of 170 and a weight of 60
- **THEN** the endpoint returns HTTP 201 with the profile holding the step-one nickname, and the session endpoint then returns hasProfile true

#### Scenario: AC-AUTH-05 an unverified account cannot create the profile

- **WHEN** an account that has not verified its email tries to sign in and create the profile
- **THEN** sign-in returns error code email_not_verified, no session cookie is set, and no profile exists

### Requirement: Password reset uses a six-digit code with limited lifetime and attempts

The forgot-password endpoint SHALL return the same HTTP 204 response whether or not the email has an account, SHALL send a 6-digit code only to a registered email, and SHALL return error code rate_limited for any email when a code was requested for it less than 60 seconds earlier (FR-AUTH-09, NFR-AUTH-02). The verify-code endpoint SHALL accept the email and code; a code is valid for 30 minutes, once, and until 3 wrong attempts. A wrong code SHALL return error code code_invalid with the remaining attempts; an expired, used or exhausted code SHALL return error code code_expired. A correct code SHALL allow exactly one new password to be set through the reset endpoint, which SHALL return code_expired when no code was verified. After the reset the old password SHALL stop working, the new password SHALL work, and every session of the account SHALL be signed out.

#### Scenario: AC-AUTH-11 forgot password answers the same for registered and unknown emails

- **WHEN** forgot password is submitted with a registered email, and separately with an unregistered email
- **THEN** both return HTTP 204 with the same body, and only the registered email is sent a code

#### Scenario: AC-AUTH-12 an expired, used or exhausted code is rejected

- **WHEN** the verify-code endpoint is called with a code requested more than 30 minutes ago, or with a code already used, or after 3 wrong attempts
- **THEN** it returns error code code_expired and the password is unchanged

#### Scenario: AC-AUTH-15 a wrong code reports the remaining attempts

- **WHEN** the verify-code endpoint is called twice with a wrong code while the code is still valid
- **THEN** the first returns error code code_invalid with remainingAttempts 2 and the second with remainingAttempts 1

#### Scenario: AC-AUTH-16 a new code cannot be requested within 60 seconds

- **WHEN** forgot password is submitted for the same email twice within 60 seconds, and again after 60 seconds
- **THEN** the second request returns error code rate_limited and sends nothing, and the third returns HTTP 204 and sends a new code

#### Scenario: AC-AUTH-13 the new password replaces the old one

- **WHEN** the correct code is verified and the reset endpoint is called with a new password
- **THEN** sign-in with the old password returns invalid_credentials and sign-in with the new password succeeds

### Requirement: Changing the password requires the current password

The change-password endpoint SHALL require the current password and SHALL return error code invalid_password without changing anything when it is wrong (FR-ACC-01, NFR-ACC-01). The new password SHALL follow the sign-up rules (FR-AUTH-05). Changing the password SHALL sign out the user's other sessions (NFR-ACC-02).

#### Scenario: AC-ACC-01 a wrong current password leaves the password unchanged

- **WHEN** the change-password endpoint is called with a wrong current password
- **THEN** it returns error code invalid_password and sign-in with the original password still succeeds

#### Scenario: AC-ACC-02 changing the password signs out the other session

- **WHEN** the same account is signed in on two sessions and the password is changed from one of them
- **THEN** the next request from the other session returns error code unauthorized

## MODIFIED Requirements

### Requirement: Sign-in keeps the session in HttpOnly cookies for 30 days and locks after repeated failures

The sign-in endpoint SHALL set the session in HttpOnly, Secure cookies that frontend JavaScript cannot read (NFR-AUTH-04), SHALL keep the user signed in for 30 days counted from the last use, renewing the 30 days whenever a request renews the session (FR-AUTH-06, FR-AUTH-07), SHALL return the same error code invalid_credentials for a wrong password and for an unknown email (NFR-AUTH-02), and SHALL lock the account for 15 minutes after 5 consecutive failures, rejecting even the correct password during the lock with error code account_locked (NFR-AUTH-03). The correct password for an account whose email is not verified SHALL return error code email_not_verified, set no session, and not count as a failure.

#### Scenario: AC-AUTH-07 the session survives closing the browser for up to 29 days

- **WHEN** a user signs in with the correct email and password
- **THEN** the response sets HttpOnly and Secure session cookies whose refresh cookie lasts 30 days, and a request carrying those cookies returns the signed-in user

#### Scenario: AC-AUTH-08 a wrong password and an unknown email get the same error

- **WHEN** sign-in is attempted with a wrong password, and separately with an email that has no account
- **THEN** both return HTTP 401 with error code invalid_credentials and identical response bodies

#### Scenario: AC-AUTH-09 the fifth consecutive failure locks the account for 15 minutes

- **WHEN** an account has failed sign-in 4 times in a row, a fifth wrong password is sent, and then the correct password is sent
- **THEN** the correct password returns error code account_locked and no session cookie is set

## REMOVED Requirements

### Requirement: Sign-up creates the account and its profile and signs the user in

**Reason**: FR-AUTH-01..03 now split sign-up into step one (nickname, email, password, then email verification) and character creation (gender, height, weight).
**Migration**: Use the sign-up step one, verify-email and create-profile endpoints described in the added requirements.

### Requirement: Password reset does not reveal accounts and links expire

**Reason**: FR-AUTH-09 replaces the reset link with a 6-digit code limited to 30 minutes, one use and 3 wrong attempts.
**Migration**: Use the forgot-password, verify-code and reset endpoints described in "Password reset uses a six-digit code with limited lifetime and attempts"; error code reset_link_invalid is replaced by code_invalid and code_expired.

### Requirement: Changing the email or password requires the current password

**Reason**: Changing the email was removed from the product (#47); the old FR-ACC-01 no longer exists and the password change is now FR-ACC-01.
**Migration**: The change-email endpoint is deleted; changing the password is covered by "Changing the password requires the current password".
