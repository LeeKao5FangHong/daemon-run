## ADDED Requirements

### Requirement: GPS switch asks for location data consent (FR-PROF-09)

Settings SHALL provide 「運動時使用 GPS」, on by default and stored on the device. While the account has not agreed to the location notice the switch SHALL be shown as off, and turning it on SHALL obtain consent before the browser asks for permission. Declining SHALL keep it off. Turning the switch off SHALL NOT remove the consent record.

#### Scenario: AC-PROF-13 agree and then allow in the browser

- **WHEN** the account has not agreed and the browser has not asked yet, and the user turns the switch on and presses 「同意」
- **THEN** the switch was shown as off, the dialog appears first, the browser asks after 「同意」, the switch is on once allowed, and one location consent record is stored

#### Scenario: AC-PROF-14 decline keeps the switch off

- **WHEN** the browser already allows location, the account has not agreed, and the user turns the switch on and presses 「不同意」
- **THEN** the switch stays off, no location is read and no consent record exists

#### Scenario: AC-PROF-15 an agreed account is not asked again

- **WHEN** the account has agreed with the switch on, and the user turns it off and on again
- **THEN** the consent dialog is not shown

### Requirement: Choose whether to ask when GPS is off (FR-PROF-10)

While GPS is off, settings SHALL offer 「詢問」 (default) or 「一律不」, stored on the device. Turning GPS on again SHALL reset the choice to 「詢問」.

#### Scenario: AC-PROF-16 turning GPS on resets the choice

- **WHEN** GPS is off with 「一律不」 selected, and the user turns GPS on and off again
- **THEN** the choice is 「詢問」
