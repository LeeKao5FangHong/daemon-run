## Purpose

Lets users see which badges they have earned and what is still missing. It shows every active badge grouped by category with earned and unearned badges kept apart, lets users search by name, and opens a detail card with the condition, the current progress and the earned time.

## ADDED Requirements

### Requirement: Badge list groups badges and separates earned from unearned

The badge list page SHALL show every active badge grouped by category (count, streak, limited), with earned badges and unearned badges shown apart, and SHALL load badge icons lazily so that each icon stays within 50 KB (FR-BADGE-01, NFR-BADGE-03). It SHALL show a loading state after 300 ms, an empty state when there are no badges, and a retryable error state when loading fails, in Traditional Chinese (NFR-COM-08, NFR-COM-11).

#### Scenario: earned and unearned badges are shown apart

- **WHEN** a user who earned 1 of 3 active badges opens the badge list
- **THEN** the earned badge appears with its earned time, the other 2 appear as locked, and each group is labelled by category

#### Scenario: loading fails

- **WHEN** the badge list request fails
- **THEN** a plain-language message and a retry button are shown, without an error code

### Requirement: Badge search filters by name

The badge list SHALL filter badges whose name contains the typed text, ignoring letter case, and SHALL show how many badges match (FR-BADGE-02).

#### Scenario: AC-BADGE-06 search by name

- **WHEN** the user searches for 「跑步」 in the badge list
- **THEN** only badges whose name contains 「跑步」 are shown

#### Scenario: search with no match

- **WHEN** the user searches for text that no badge name contains
- **THEN** an empty result message is shown and the search text stays editable

### Requirement: Badge detail card shows condition, progress and earned time

Selecting a badge SHALL open a detail card with its description, its acquisition condition and the current progress as 「current / target unit」; an earned badge SHALL also show its earned time, and an unearned badge SHALL be shown as locked (FR-BADGE-03). The card SHALL be operable with the keyboard and keep focus visible (NFR-COM-06).

#### Scenario: AC-BADGE-04 progress toward a distance badge

- **GIVEN** the user has run 98 km in total and has not earned 「跑步 100 公里」
- **WHEN** the user opens the detail card of 「跑步 100 公里」
- **THEN** the card shows 「98 / 100 公里」

#### Scenario: earned badge shows its earned time

- **WHEN** the user opens the detail card of an earned badge
- **THEN** the card shows the earned date and time and no locked label
