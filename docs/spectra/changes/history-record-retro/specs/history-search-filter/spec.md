## Purpose

Keyword search and filtering of the history list. It documents behavior already implemented with sample data.

## ADDED Requirements

### Requirement: Search records by keyword or tag
The system SHALL search titles and tag names, search only tags for a keyword starting with #, list matching tags while typing and remember recent searches.

#### Scenario: pick a suggested tag
- **WHEN** the user picks a suggested tag
- **THEN** the list is searched with # and the tag name, and it is kept in recent searches

#### Scenario: typing without submitting
- **WHEN** the user leaves the search screen without submitting
- **THEN** the typed text is kept and the list is unchanged

### Requirement: Filter panel applies on confirm
The system SHALL filter by type, tag, mood, distance and date range, applying only on 「套用篩選」 (FR-HIST-03, FR-HIST-06, FR-HIST-08).

#### Scenario: all types selected
- **WHEN** all three activity types are selected
- **THEN** the selection returns to 「全部」

#### Scenario: long distances
- **WHEN** a record longer than 10 km exists
- **THEN** the distance upper bound is the longest record
