## ADDED Requirements

### Requirement: Location data consent comes before reading location (FR-REC-26)

When the account has not agreed to the location notice, starting a GPS recording SHALL obtain that consent before the browser asks for permission, including when the browser already allows location. Declining SHALL read no location, turn off 「運動時使用 GPS」, and offer 「只計時」 and 「改用手動輸入」.

#### Scenario: AC-REC-33 consent is asked before the browser permission

- **WHEN** neither consent nor browser permission exists, and the user starts a GPS recording, presses 「允許定位」 and presses 「同意」 in the dialog
- **THEN** the consent dialog appears first, the browser asks for permission only after 「同意」, and one location consent record is stored

#### Scenario: AC-REC-34 an allowed browser still asks for consent first

- **WHEN** the browser already allows location, the account has not agreed, and the user starts a GPS recording
- **THEN** the explanation screen is shown without reading location, 「允許定位」 opens the consent dialog, and location is read only after 「同意」

#### Scenario: AC-REC-35 declining allows timer only

- **WHEN** the user presses 「不同意」 in the consent dialog and then 「只計時」
- **THEN** no location was read and no consent record exists, 「運動時使用 GPS」 is off, 「只計時」 and 「改用手動輸入」 are offered, and the workout can start with the timer only

#### Scenario: AC-REC-36 consent on another device counts

- **WHEN** the user agreed on a phone, signs in to the same account on a computer and starts a GPS recording
- **THEN** the consent dialog is not shown

#### Scenario: AC-REC-37 agreeing needs a connection

- **WHEN** the consent dialog is open without a network connection and the user presses 「同意」
- **THEN** a message says the connection failed, the dialog stays open and no location is read, and after 「不同意」 the user can use the timer only

### Requirement: A disabled GPS switch asks or uses the timer only (FR-REC-27)

When 「運動時使用 GPS」 is off, starting a workout SHALL show the explanation screen if the setting is 「詢問」, and SHALL go straight to choosing the activity with the timer only if it is 「一律不」. Neither SHALL read location.

#### Scenario: AC-REC-38 ask or never ask

- **WHEN** the switch is off and the user starts a workout with 「詢問」, then with 「一律不」
- **THEN** the first shows the explanation screen, the second goes straight to choosing the activity with the timer only, and neither reads location
