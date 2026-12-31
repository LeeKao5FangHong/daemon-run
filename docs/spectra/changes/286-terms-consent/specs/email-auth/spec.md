## ADDED Requirements

### Requirement: Registration step one links to the legal documents (FR-AUTH-22)

Registration step one SHALL show one line with links to the privacy policy and the terms of service. Each link SHALL open the content in a dialog.

#### Scenario: AC-AUTH-29 read the documents without losing the form

- **WHEN** the user has filled in the nickname and email in step one, presses 「隱私權政策」, closes it and presses 「服務條款」
- **THEN** each opens its content in a dialog, and the filled fields are kept after closing

### Requirement: Character creation requires consent to both documents (FR-AUTH-23)

「建立角色」 SHALL show separate checkboxes for the privacy policy and the terms of service, both unticked by default. 「完成設定」 SHALL stay disabled until both are ticked, and completing SHALL record the consent. This SHALL apply to both email and Google registration.

#### Scenario: AC-AUTH-30 both ticks are needed to complete

- **WHEN** gender, height and weight are filled in correctly and the user ticks none, then one, then both documents and presses 「完成設定」
- **THEN** the button is disabled for none and one, and with both ticked the home page opens and consent records exist for the current versions of both documents

#### Scenario: AC-AUTH-31 Google registration has the same ticks

- **WHEN** a first-time Google user reaches 「建立角色」 and fills in the fields without ticking the documents
- **THEN** the same two unticked checkboxes are shown and 「完成設定」 is disabled
