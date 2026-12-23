## Purpose

Defines how users pick, add, remove and delete activity tags. It covers the search screen and the create and edit record forms, and separates removing a tag from one record from deleting it from the whole system.

## ADDED Requirements

### Requirement: Search screen lists all tags

The search screen SHALL list every tag the user owns under the heading "最近標籤" as soon as it opens, before any text is typed, ordered with the most recently used tag first. Tags SHALL flow left to right and wrap onto the next row when the row is full. Typing text SHALL filter the list to tags whose name contains the text. Tapping a tag SHALL start a search for that tag. (Provisional: not stated in docs/specs; matches the Penpot design 56_Search_Typing.)

#### Scenario: All tags are shown before typing

- **GIVEN** the user owns the tags "河濱公園", "河濱夜跑" and "晨跑"
- **WHEN** the user opens the search screen and has typed nothing
- **THEN** all three tags are shown, each as "#name" with an X on its right
- **AND** tags that do not fit in one row continue on the next row

#### Scenario: Typing filters the tag list

- **GIVEN** the user owns the tags "河濱公園", "河濱夜跑" and "晨跑"
- **WHEN** the user types "河濱"
- **THEN** only "河濱公園" and "河濱夜跑" are shown

### Requirement: Deleting a tag from a tag list removes it system-wide

Every tag in a tag list (search screen, mobile picker screen, desktop dropdown) SHALL have an X. Tapping the X SHALL open a confirmation dialog stating that the tag will be removed from all records and deleted, that this cannot be undone, and asking the user to confirm. The records themselves SHALL be kept. After the user confirms, the tag SHALL be deleted and no record SHALL carry it. Cancelling SHALL change nothing. (FR-EDIT-12)

#### Scenario: AC-EDIT-10 confirming deletes the tag from every record

- **GIVEN** the tag "晨跑" is used by 3 records
- **WHEN** the user taps the X on "晨跑" and confirms
- **THEN** the 3 records no longer have the tag and are still in the list

#### Scenario: Cancelling keeps the tag

- **GIVEN** the tag "晨跑" is shown in a tag list
- **WHEN** the user taps the X on "晨跑" and then cancels
- **THEN** the tag is still in the list and on its records

#### Scenario: A deleted tag disappears from the open form

- **GIVEN** the record form has "晨跑" in its selected tags
- **WHEN** the user deletes "晨跑" system-wide from the tag list
- **THEN** "晨跑" is no longer in the selected tags

### Requirement: Selected tags are shown as removable chips

The create and edit record forms SHALL show the record's tags as chips in the form "#name X" inside the tag input field, in front of the text being typed. Tapping the X SHALL open a confirmation dialog; after confirmation the tag SHALL be removed from this record only and SHALL remain available in all tag lists. (FR-EDIT-11; provisional for the chip layout.)

#### Scenario: Removing a tag from one record only

- **GIVEN** the tag "晨跑" is used by records A and B and the user is editing record A
- **WHEN** the user taps the X on the "#晨跑" chip, confirms, and saves
- **THEN** record A no longer has "晨跑", record B still has it, and "晨跑" is still listed in the search screen

#### Scenario: Cancelling keeps the chip

- **WHEN** the user taps the X on a chip and cancels the confirmation
- **THEN** the chip stays

### Requirement: Tag input opens a picker by screen size

Focusing the tag input on a phone-width screen SHALL open a full-screen tag picker styled like the search screen, listing all tags. Focusing it on a desktop-width screen SHALL show a list of tags under the input without leaving the form. Tapping a tag in either SHALL add it to the record's selected tags. (Provisional: not stated in docs/specs; matches the Penpot design 56_Search_Typing.)

#### Scenario: Phone width opens the picker screen

- **GIVEN** the viewport is narrower than the md breakpoint
- **WHEN** the user taps the tag input in the create or edit form
- **THEN** the full-screen tag picker opens with all tags listed
- **AND** choosing a tag returns to the form with that tag added as a chip

#### Scenario: Desktop width shows a dropdown list

- **GIVEN** the viewport is at least the md breakpoint
- **WHEN** the user focuses the tag input
- **THEN** a list of tags appears under the input and the form stays in place

### Requirement: New tags are created by typing

Typing a name that is not an existing tag and confirming it with Enter, comma, 、 or space SHALL add it to the record as a new tag chip. A name already selected SHALL NOT be added twice. A leading "#" SHALL be ignored. The new tag SHALL be saved with the record. (FR-EDIT-11; separators follow the current form behavior.)

#### Scenario: Typing a new tag

- **GIVEN** no tag named "河濱" exists
- **WHEN** the user types "#河濱" and presses Enter, then saves the record
- **THEN** the record has the tag "河濱" and it appears in the search screen's tag list

#### Scenario: Duplicates are collapsed

- **WHEN** the user types "晨跑" twice
- **THEN** only one "#晨跑" chip is shown

### Requirement: Typing a tag that does not exist offers a create button

A leading "#" in the search screen SHALL be detected as a tag search: only tags are listed and the keyword-search row SHALL NOT be shown. In the search screen, the mobile picker screen and the desktop dropdown, when the typed tag name matches no existing tag, the typed name SHALL be shown as a dashed "#name" tag with an "新增標籤" button inside it. Pressing the button SHALL create the tag. In the picker screen and dropdown the new tag SHALL also be added to the record's selected tags. (Provisional: not stated in docs/specs.)

#### Scenario: Create button appears for an unknown tag

- **GIVEN** no tag named "夜跑" exists
- **WHEN** the user types "#夜跑" in the search screen
- **THEN** only tags are listed, the keyword-search row is hidden, and "#夜跑" is shown with an "新增標籤" button

#### Scenario: Creating the tag from the record form

- **GIVEN** no tag named "夜跑" exists
- **WHEN** the user types "夜跑" in the tag input and presses the "新增標籤" button
- **THEN** the tag "夜跑" exists, a "#夜跑" chip is shown on the record, and the "新增標籤" button is gone

#### Scenario: No create button for an existing tag

- **GIVEN** the tag "晨跑" exists
- **WHEN** the user types "晨跑"
- **THEN** no "新增標籤" button is shown

### Requirement: Tag lists are ordered by recent use

Every tag list (search screen, mobile picker screen, desktop dropdown) SHALL be ordered with the most recently used tag first. A tag's last use is the start time of the newest non-deleted record that carries it. Tags that no record uses SHALL come after used tags, newest created first. The mobile picker screen SHALL title this list "最近標籤". (Provisional: not stated in docs/specs.)

#### Scenario: Most recently used tag comes first

- **GIVEN** "晨跑" is on a record starting 2026-12-10, "通勤" on a record starting 2026-12-05, and "環島" is on no record
- **WHEN** a tag list is shown
- **THEN** the order is "晨跑", "通勤", "環島"

#### Scenario: Deleted records do not count as use

- **GIVEN** "已刪" is only on a deleted record and "通勤" is on a record starting 2026-12-05
- **WHEN** a tag list is shown
- **THEN** "通勤" comes before "已刪"

### Requirement: Tag lists are split into sections by what was typed

Every tag list SHALL show the user's tags under the heading "最近標籤" while nothing is typed. Once a name is typed, the typed name SHALL be shown under the heading "未查詢到此標籤" with the create button only when it is not an existing tag, and tags whose names contain the typed text SHALL be shown under the heading "相關標籤" only when at least one such tag exists. (Provisional: not stated in docs/specs.)

#### Scenario: Nothing typed shows recent tags

- **GIVEN** the user owns the tags "晨跑" and "晨泳"
- **WHEN** a tag list is shown and nothing is typed
- **THEN** both tags are under "最近標籤" and there is no "相關標籤" or "未查詢到此標籤" section

#### Scenario: Partial name shows both sections

- **GIVEN** the user owns the tags "晨跑" and "晨泳"
- **WHEN** the user types "晨"
- **THEN** "晨" is shown under "未查詢到此標籤" and "晨跑" and "晨泳" are shown under "相關標籤"

#### Scenario: Full existing name shows only related tags

- **GIVEN** the user owns the tag "晨跑"
- **WHEN** the user types "晨跑"
- **THEN** "晨跑" is shown under "相關標籤" and there is no "未查詢到此標籤" section
