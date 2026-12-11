## Purpose

The form used to create a manual record and to edit an existing one. It documents behavior already implemented with sample data.

## ADDED Requirements

### Requirement: Record form collects a record
The system SHALL offer title, activity type (default walk), start and end time (default end now, start one day earlier), distance with at most two decimals, and optional note, tags and mood, and SHALL keep filled optional fields visible when collapsed (FR-REC-01, FR-REC-14, FR-REC-15).

#### Scenario: missing required data
- **WHEN** the time range or distance is not filled
- **THEN** the create button is disabled

#### Scenario: untitled record
- **WHEN** a record without a title is submitted
- **THEN** the confirmation states the title will be the start date and activity type

#### Scenario: tag separators
- **WHEN** tags are separated by comma, ideographic comma, space or #
- **THEN** each distinct tag is saved once

### Requirement: Date and time picker never exceeds now
The system SHALL pick date and time in a bottom sheet that applies only on confirm and offers no value later than the current minute.

#### Scenario: cancel the picker
- **WHEN** the user cancels, drags the sheet down or presses Escape
- **THEN** the time is unchanged

### Requirement: Saving is confirmed first
The system SHALL ask for confirmation before creating or saving, and the edit form SHALL restore the stored values on 「復原」.

#### Scenario: confirm create
- **WHEN** the user confirms
- **THEN** the record is stored, 「建立成功」 is shown and the list returns

### Requirement: Edit form protects fields
The system SHALL keep time and distance read-only for non-manual records and SHALL NOT save a manual record shorter than 10 minutes (FR-EDIT-02, FR-EDIT-04).

#### Scenario: AC-EDIT-03 too short
- **WHEN** a manual record is shorter than 10 minutes
- **THEN** it cannot be saved
