## MODIFIED Requirements

### Requirement: Sign out (FR-AUTH-08)

The system SHALL let a signed-in user sign out after confirming in a dialog, from any page that offers sign out. After signing out the system SHALL show the welcome screen and SHALL NOT remember the page the user signed out from. When the session ends for any other reason, this requirement does not apply.

#### Scenario: AC-AUTH-10 signing out hides records from the back button

- **WHEN** a signed-in user presses sign out, confirms in the dialog, and then presses the browser back button
- **THEN** the welcome screen is shown and no record can be seen on the previous page

##### Example: pages the user signs out from

| Page          | After confirming | After browser back |
| ------------- | ---------------- | ------------------ |
| /             | /welcome         | /welcome           |
| /history      | /welcome         | /welcome           |
| /badges       | /welcome         | /welcome           |
| /profile      | /welcome         | /welcome           |

#### Scenario: AC-AUTH-10 the next account does not land on the previous user's page

- **WHEN** a user signs out from `/history` and another account then signs in without reloading the app
- **THEN** the home page opens, not `/history`

---
### Requirement: Welcome and entry screens for signed-out visitors (FR-AUTH-14)

The system SHALL show the welcome screen 「準備好冒險了嗎？」 every time a signed-out visitor opens the app. Its 「開始」 button SHALL open the entry screen, where 「新玩家」 opens registration step one and 「登入」 opens the sign-in page. A signed-out visitor opening any other page URL SHALL go to the sign-in page instead and SHALL return to that page after signing in. This includes URLs that open a dialog over the home page.

#### Scenario: AC-AUTH-18 opening the app shows welcome then entry

- **WHEN** a signed-out visitor opens the app, presses 「開始」, then presses 「新玩家」 or 「登入」
- **THEN** the welcome screen 「準備好冒險了嗎？」 appears first; 「開始」 shows the entry screen; 「新玩家」 opens registration step one and 「登入」 opens the sign-in page

#### Scenario: FR-AUTH-14 a URL that opens a dialog also goes to the sign-in page

- **WHEN** a signed-out visitor opens the URL of a page that the app shows as a dialog over the home page, then signs in
- **THEN** the sign-in page is shown first, and after signing in the home page opens with that dialog

##### Example: dialog URLs

| URL            | Viewport         | Signed out | After signing in                    |
| -------------- | ---------------- | ---------- | ----------------------------------- |
| /mood-calendar | any              | /login     | home page with the mood calendar    |
| /profile       | 1024 px or wider | /login     | home page with the settings dialog  |
