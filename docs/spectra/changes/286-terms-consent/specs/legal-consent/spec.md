## Purpose

Publishes the privacy policy, the terms of service and the location notice as versioned documents, and records which account agreed to which version. It exists so that users can read what is collected and the operator can prove consent.

## ADDED Requirements

### Requirement: Legal documents have public pages (FR-CONS-01)

The system SHALL serve the privacy policy at `/privacy`, the terms of service at `/terms` and the location notice at `/location-notice` without signing in. Each page SHALL show the version and the content. Dialogs inside the app SHALL show the same content as the page. The content SHALL be loaded only when it is opened (NFR-CONS-03).

#### Scenario: AC-CONS-01 public pages open without signing in

- **WHEN** a signed-out visitor opens `/privacy`, `/terms` and `/location-notice`
- **THEN** each page shows the current content, its version date and the list of versions, without redirecting to the login page

#### Scenario: AC-CONS-03 the dialog shows the same content and keeps the form

- **WHEN** the user on 「建立角色」 presses 「隱私權政策」 and then closes the dialog
- **THEN** the dialog showed the same content as `/privacy`, and the filled fields and ticks are unchanged

### Requirement: Each document keeps every version (FR-CONS-02, FR-CONS-03)

Each document SHALL have its own versions, one file per version, recording the version date, a change summary and whether consent is required again. The version with the latest date SHALL be the current one. The public page SHALL list all versions with their summaries and open older ones; an older version SHALL be labelled 「這是舊版」 with a link to the current version.

#### Scenario: AC-CONS-02 open an older version and return

- **WHEN** the privacy policy has two versions, the visitor opens the older one from the version list on `/privacy` and then presses 「看目前版本」
- **THEN** the older content is shown with 「這是舊版」, and pressing the link returns to the current version

### Requirement: Published versions cannot be changed (NFR-CONS-02)

The pull request check SHALL fail when a version file that already exists on the base branch is modified, renamed or deleted, and SHALL verify that the files match the version list used by the app and the API.

#### Scenario: AC-CONS-12 editing a published version fails the check

- **WHEN** a privacy policy version exists on `dev` and three pull requests modify that file, delete that file, and add a new version
- **THEN** the first two fail with a message to add a new version instead, and the third passes

### Requirement: Consent is recorded per account and version (FR-CONS-04, NFR-CONS-01)

When a user agrees, the backend SHALL record the account, the document, the version and the time, with the time produced by the backend. Records SHALL only be added; users SHALL NOT be able to change or delete them, and SHALL read only their own. The same version SHALL NOT be asked again, including on another device.

#### Scenario: AC-CONS-05 the same version is asked once per account

- **WHEN** the user agreed to the current versions on a phone, reloads the page and then signs in on a computer
- **THEN** the consent screen is not shown on either device

#### Scenario: AC-CONS-11 consent records are readable only by their owner and cannot be changed

- **WHEN** two accounts have consent records and one of them reads, updates and deletes the records of both
- **THEN** only its own records are returned, and the update and the delete both fail

### Requirement: Existing accounts agree before continuing (FR-CONS-05, FR-CONS-06, FR-CONS-07)

When a signed-in account with a character has a privacy policy or terms version that needs consent, the system SHALL show the consent screen first, listing only the documents that need consent. 「同意並繼續」 SHALL stay disabled until all of them are ticked. The screen SHALL offer sign-out and account deletion. The screen SHALL NOT be shown while a workout is being timed.

#### Scenario: AC-CONS-04 an existing account agrees and continues to the requested page

- **WHEN** an existing account without consent records opens `/history`, ticks one document, then ticks the other and presses 「同意並繼續」
- **THEN** the consent screen is shown first, the button is disabled with one tick, and after agreeing `/history` is shown and two consent records are stored

#### Scenario: AC-CONS-06 sign out or delete the account from the consent screen

- **WHEN** the user on the consent screen presses 「登出」, signs in again, presses 「刪除帳號」 and completes the confirmation
- **THEN** signing out returns to the welcome screen, and deletion follows the same flow as in settings and enters the 30-day pending period

#### Scenario: AC-CONS-09 a running workout is not interrupted

- **WHEN** a workout is being timed while a document needs consent, the user reloads the timing screen, ends the workout and returns to the home page
- **THEN** the timing screen is unaffected, and the consent screen is shown after leaving it

### Requirement: Only marked versions ask for consent again (FR-CONS-08)

A document SHALL need consent when the account has no consent record for the latest version marked as requiring consent or for any later version. The first version SHALL always require consent.

#### Scenario: AC-CONS-07 a new version that requires consent is asked again

- **WHEN** the account agreed to the older versions of both documents and a new privacy policy version that requires consent is published
- **THEN** the consent screen lists only the privacy policy, and the user can continue after agreeing

#### Scenario: AC-CONS-08 a new version that does not require consent is not asked

- **WHEN** the account agreed to the older version and a new version that does not require consent is published
- **THEN** the consent screen is not shown, and `/privacy` shows the new content

##### Example: which documents need consent

| Versions (requires consent) | Agreed version | Needs consent |
| --------------------------- | -------------- | ------------- |
| 2027-01-01 (yes) | none | yes |
| 2027-01-01 (yes) | 2027-01-01 | no |
| 2027-01-01 (yes), 2027-03-01 (no) | 2027-01-01 | no |
| 2027-01-01 (yes), 2027-03-01 (no) | none | yes |
| 2027-01-01 (yes), 2027-03-01 (yes) | 2027-01-01 | yes |
| 2027-01-01 (yes), 2027-03-01 (yes), 2027-04-01 (no) | 2027-03-01 | no |

### Requirement: An outdated version is not recorded (FR-CONS-09)

When the submitted version is not the current version, the API SHALL record nothing and return `terms_outdated`, and the app SHALL show 「條款已更新，請重新整理後再看一次」.

#### Scenario: AC-CONS-10 submitting an outdated version

- **WHEN** the consent screen stays open while a document changes version, and the user ticks and submits the older version
- **THEN** nothing is recorded and 「條款已更新，請重新整理後再看一次」 is shown

### Requirement: Settings link to the documents (FR-CONS-10)

The account section in settings SHALL link to the privacy policy and the terms of service, and the GPS switch SHALL have a link to the location notice next to it.

#### Scenario: AC-CONS-13 reread the documents from settings

- **WHEN** the signed-in user presses 「隱私權政策」 in the account section and 「定位資料說明」 next to the GPS switch
- **THEN** each opens its own content
