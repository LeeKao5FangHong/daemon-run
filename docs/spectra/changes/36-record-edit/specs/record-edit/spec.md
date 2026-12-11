## Purpose

Lets users correct, hide, delete and restore their activity records and see what changed. It keeps the record list and detail consistent with those operations.

## ADDED Requirements

### Requirement: Edit activity fields
The system SHALL let the user change the activity type and note, and SHALL let manual records change start time, duration, distance and ascent while keeping them read-only for GPS and imported records (FR-EDIT-01, FR-EDIT-02, FR-EDIT-03). The system SHALL NOT save a record shorter than 10 minutes (FR-EDIT-04).

#### Scenario: AC-EDIT-01 change walk to run
- **WHEN** a GPS walk record is changed to run and saved
- **THEN** kcal is recalculated for running, the detail shows 「已編輯」 and the edit history holds the type before and after

#### Scenario: AC-EDIT-02 track-based fields are read-only
- **WHEN** the user edits a GPS or imported record
- **THEN** distance and ascent are read-only with the explanation 「由軌跡計算」

#### Scenario: AC-EDIT-03 too short
- **WHEN** a 30-minute manual record is changed to 5 minutes
- **THEN** it cannot be saved and the user is told to delete it instead

#### Scenario: AC-EDIT-04 list and detail stay in sync
- **WHEN** the duration of a record is changed
- **THEN** the list and detail show the recalculated kcal

### Requirement: Edit title, mood and tags
The system SHALL let the user change title, mood and tags without recalculating, SHALL require a title, and SHALL NOT change the title when type or start time changes (FR-EDIT-11).

#### Scenario: AC-EDIT-09 change mood
- **WHEN** mood is changed from 普通 to 開心 and saved
- **THEN** kcal is unchanged and the edit history holds the mood before and after

#### Scenario: AC-EDIT-11 title is kept
- **WHEN** a manual record titled 「白天的健走」 is changed to run
- **THEN** the title stays 「白天的健走」

#### Scenario: AC-EDIT-12 empty title
- **WHEN** the title of an 18:00 run titled 「晨間慢跑」 is erased and saved
- **THEN** the placeholder is 「黃昏的跑步」, 「請輸入標題」 is shown and the title stays 「晨間慢跑」

### Requirement: Delete tags
The system SHALL let the user delete a tag after a confirmation, removing it from all records while keeping the records. Tags SHALL NOT be renamed (FR-EDIT-12).

#### Scenario: AC-EDIT-10 delete a used tag
- **WHEN** the tag 「晨跑」 used by 3 records is deleted and confirmed
- **THEN** the 3 records no longer have it and remain in the list

### Requirement: Hide and unhide
The system SHALL let the user hide and unhide a record from its detail (FR-EDIT-07, FR-DTL-05).

#### Scenario: AC-EDIT-05 hide then unhide
- **WHEN** a record is hidden and later unhidden
- **THEN** it leaves the default list while hidden and returns afterwards

### Requirement: Recently deleted and restore
The system SHALL move deleted records to 「最近刪除」 and allow restoring them within 30 days (FR-EDIT-08). Each record there SHALL show 「N 天後自動刪除」 in dark red (N at most 30), and the delete and restore buttons SHALL show the number of selected records in parentheses.

#### Scenario: AC-EDIT-06 delete and restore
- **WHEN** a record is deleted and then restored from 「最近刪除」
- **THEN** it disappears from the list, shows 「30 天後自動刪除」, and returns to its original position

#### Scenario: AC-EDIT-07 expired
- **WHEN** a record was deleted 30 days ago
- **THEN** it is not shown in 「最近刪除」 and cannot be restored

### Requirement: Edit history
The system SHALL record time, field, before and after for every edit, hide, unhide, delete and restore, and SHALL show 「已編輯」 on the detail and the history in a sheet opened from the menu item 「編修紀錄」 (FR-EDIT-05, FR-DTL-04).

#### Scenario: AC-DTL-03 view history
- **WHEN** a record changed from walk to run is opened and 「編修紀錄」 is chosen in the menu
- **THEN** 「已編輯」 is shown on the detail, and the sheet shows the previous and new type and the edit time

### Requirement: Version conflict
The system SHALL reject a save based on an outdated version and ask the user to reload (NFR-EDIT-02).

#### Scenario: AC-EDIT-08 second save
- **WHEN** two editors of the same record save one after the other
- **THEN** the second sees 「紀錄已被更新，請重新載入」 and the first change is not overwritten
