# email-auth Specification

## Purpose

Let a visitor register with nickname, email and password, verify the email, create a character (gender, height, weight), sign in and out, and reset a forgotten password, so that every record belongs to a member account and only signed-in users can reach the app.

## Requirements

### Requirement: Register with nickname, email and password (FR-AUTH-01)

The system SHALL let a visitor register with a nickname, an email and a password, and SHALL require the password to be entered twice.

#### Scenario: AC-AUTH-05 submitting step one creates the account and asks for email verification

- **WHEN** the visitor has correctly filled in step one of registration and presses 「下一步」
- **THEN** the account is created, the screen shows the 「請到信箱驗證」 banner with a resend button, and the visitor cannot enter character creation before the email is verified

---
### Requirement: Create a character in registration step two (FR-AUTH-02)

The system SHALL ask for gender, height and weight in registration step two 「建立角色」; all three SHALL be required. The timezone SHALL be filled in automatically from the browser.

#### Scenario: AC-AUTH-04 missing or out-of-range character fields block completion

- **WHEN** the user on the character creation screen leaves gender unselected, leaves height or weight empty, or enters height 300 or weight 500
- **THEN** 「完成設定」 cannot be pressed, the height hint shows the range 100–250 cm and the weight hint shows the range 20–200 kg

---
### Requirement: Email verification gates character creation (FR-AUTH-03)

The system SHALL send a verification email after registration step one and SHALL allow resending it. The user SHALL reach the registration success screen and character creation only after clicking the verification link.

#### Scenario: AC-AUTH-06 verification link returns to the registration success screen

- **WHEN** the user who received the verification email clicks the link in it
- **THEN** the app opens the registration success screen and a toast at the top shows 「已驗證完成」

---
### Requirement: Registered email is reported with next steps (FR-AUTH-04)

The system SHALL tell the visitor when the email is already registered and SHALL offer 「前往登入」 and 「換一個信箱」.

#### Scenario: AC-AUTH-03 already registered email

- **WHEN** the visitor submits step one with an email that already has an account
- **THEN** the screen shows 「此信箱已註冊」 with the buttons 「前往登入」 and 「換一個信箱」, and pressing 「前往登入」 returns to the login page

---
### Requirement: Fields are validated as the user types (FR-AUTH-05)

The system SHALL validate fields as the user types: email format; password at least 8 characters containing both letters and digits; both passwords equal; height 100–250 cm; weight 20–200 kg.

#### Scenario: AC-AUTH-01 invalid email format

- **WHEN** the visitor on registration step one enters 「abc@」 and leaves the field
- **THEN** 「信箱格式不正確」 is shown below the field and 「下一步」 cannot be pressed

#### Scenario: AC-AUTH-02 invalid or mismatched password

- **WHEN** the visitor on registration step one, with a valid email, enters a 7-character password, a password with only letters or only digits, or two different passwords
- **THEN** the matching error is shown and the visitor cannot go to the next step

##### Example: password rules

| Password   | Confirm    | Expected                    |
| ---------- | ---------- | --------------------------- |
| `abc1234`  | `abc1234`  | error: at least 8           |
| `abcdefgh` | `abcdefgh` | error: needs letters+digits |
| `12345678` | `12345678` | error: needs letters+digits |
| `abcd1234` | `abcd1235` | error: passwords differ     |
| `abcd1234` | `abcd1234` | valid                       |

---
### Requirement: Sign in with email and password (FR-AUTH-06)

The system SHALL let a user sign in with email and password and SHALL show an error message when sign-in fails. The message MUST NOT reveal whether the account exists (NFR-AUTH-02).

#### Scenario: AC-AUTH-08 wrong password and unknown email show the same message

- **WHEN** a signed-out visitor signs in once with a wrong password and once with an email that does not exist
- **THEN** both attempts show 「信箱或密碼錯誤，請再試一次」

#### Scenario: AC-AUTH-09 locked account shows a retry-later toast

- **WHEN** the account has failed to sign in 4 times in a row and the user enters a wrong password once more and then the correct password
- **THEN** a toast shows 「請 15 分鐘後再試」 and the correct password cannot sign in within 15 minutes

---
### Requirement: Session lasts 30 days (FR-AUTH-07)

The system SHALL keep the user signed in for 30 days.

#### Scenario: AC-AUTH-07 signed-in user stays signed in after reopening the browser

- **WHEN** a signed-out user with an account signs in with the correct email and password, closes the browser and reopens it within 29 days
- **THEN** the user enters the home page after signing in and does not need to sign in again after reopening

---
### Requirement: Sign out (FR-AUTH-08)

The system SHALL let a signed-in user sign out.

#### Scenario: AC-AUTH-10 signing out hides records from the back button

- **WHEN** a signed-in user presses sign out and then the browser back button
- **THEN** the login page is shown and no record can be seen on the previous page

---
### Requirement: Forgot password with a 6-digit code (FR-AUTH-09)

The system SHALL send a 6-digit code to the email for a forgotten password. The code SHALL be valid for 30 minutes, usable once, and allow at most 3 wrong entries. Two sends SHALL be at least 60 seconds apart. The response MUST NOT reveal whether the account exists (NFR-AUTH-02).

#### Scenario: AC-AUTH-11 registered and unregistered emails get the same screen

- **WHEN** the visitor on the forgot password page submits a registered email and, separately, an unregistered email
- **THEN** both go to the code entry screen showing 「驗證碼已寄至」 and the masked email, and only the registered one receives an email

#### Scenario: AC-AUTH-12 expired, used or locked code

- **WHEN** the visitor enters a code that is older than 30 minutes, already used, or already entered wrongly 3 times
- **THEN** the screen says the code is no longer valid and returns to the login page to request again

#### Scenario: AC-AUTH-15 wrong code shows remaining attempts

- **WHEN** the visitor on the code entry screen, with a still valid code, enters a wrong code
- **THEN** the screen shows 「驗證碼錯誤，請重新輸入（剩餘 2 次）」 and the remaining count decreases with each wrong entry

#### Scenario: AC-AUTH-16 resend waits 60 seconds

- **WHEN** the visitor on the code entry screen, right after a code was sent, looks at 「重新發送」 and presses it after 60 seconds
- **THEN** within 60 seconds the button cannot be pressed and shows the remaining seconds; after 60 seconds it can be pressed, sends a new code and restarts the 60-second countdown

---
### Requirement: Reset password and notify the account (FR-AUTH-10)

The system SHALL let the visitor set a new password after entering the correct code, and SHALL send an account security notification email after a successful reset.

#### Scenario: AC-AUTH-13 new password replaces the old one

- **WHEN** the visitor who entered the correct code enters and confirms a new password and submits
- **THEN** the screen shows completion and returns to the login page; the old password cannot sign in and the new one can; the email receives an account security notification

---
### Requirement: Registration success and add to home screen (FR-AUTH-13)

The system SHALL show the registration success screen after email verification, with a 「建立角色」 button that opens step two. After character creation is completed, the system SHALL enter the home page and ask whether to add the app to the home screen.

#### Scenario: AC-AUTH-14 completing character creation offers add to home screen

- **WHEN** the user with a verified email on the registration success screen presses 「建立角色」, fills every field correctly and presses 「完成設定」
- **THEN** the home page opens with the 「加到主畫面」 dialog offering 「立即加入」 and 「稍後再說」

---
### Requirement: Welcome and entry screens for signed-out visitors (FR-AUTH-14)

The system SHALL show the welcome screen 「準備好冒險了嗎？」 every time a signed-out visitor opens the app. Its 「開始」 button SHALL open the entry screen, where 「新玩家」 opens registration step one and 「登入」 opens the sign-in page. A signed-out visitor opening any other page URL SHALL go to the sign-in page instead.

#### Scenario: AC-AUTH-18 opening the app shows welcome then entry

- **WHEN** a signed-out visitor opens the app, presses 「開始」, then presses 「新玩家」 or 「登入」
- **THEN** the welcome screen 「準備好冒險了嗎？」 appears first; 「開始」 shows the entry screen; 「新玩家」 opens registration step one and 「登入」 opens the sign-in page
