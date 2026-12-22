# badge-list Specification

## Purpose

Lets users see which badges they have earned and what is still missing. It shows every active badge in sections (newly earned, sport, record, other), lets users filter by category, switch by earned status, search by name, see their overall collection progress, switch between a grid and a list view, and open a detail card with the condition, the current progress and the earned time.

## Requirements

### Requirement: Badge list shows badges in sections with category filter and status switch

The badge list page SHALL show every active badge in sections, decided in this order: an earned badge the user had not yet seen before entering the list goes to 新獲得 (new) and returns to its own section the next time the list is entered; a limited badge goes to 其他 (other); a badge whose rule names an activity type, or whose metric is distance, duration or kcal, goes to 運動 (sport); every other badge goes to 紀錄相關 (record) (FR-BADGE-01). Sections SHALL be shown in the order 新獲得, 運動, 紀錄相關, 其他, and a section with no badges SHALL NOT be shown. Within each section earned badges SHALL come before unearned badges. The list SHALL filter by category (count, streak, limited, multiple selectable) and switch by earned status (all, earned, unearned) (FR-BADGE-01). Badge icons SHALL load lazily and each icon SHALL stay within 50 KB (NFR-BADGE-03). The page SHALL show a loading state after 300 ms, an empty state when there are no badges, and a retryable error state when loading fails, in Traditional Chinese (NFR-COM-08, NFR-COM-11).

#### Scenario: AC-BADGE-08 badges are placed in sections by the section rule

- **GIVEN** 「第一次跑步」「累計 300 大卡」「第一次紀錄」「連續達成7天」「2026 聖誕節」 are active and none is earned
- **WHEN** the user opens the badge list
- **THEN** 「第一次跑步」 and 「累計 300 大卡」 are in 運動, 「第一次紀錄」 and 「連續達成7天」 are in 紀錄相關, and 「2026 聖誕節」 is in 其他

#### Scenario: AC-BADGE-09 category filter shows only the chosen category

- **GIVEN** active badges include count, streak and limited badges
- **WHEN** the user selects only 「連續達成」 in the category filter and applies it
- **THEN** only streak badges are shown

#### Scenario: AC-BADGE-10 status switch shows only unearned badges

- **GIVEN** 3 badges are active and 1 is earned
- **WHEN** the user switches the earned status to 「未取得」
- **THEN** only the other 2 unearned badges are shown

#### Scenario: earned badges come first within a section

- **WHEN** a section holds both earned and unearned badges
- **THEN** the earned badges are listed before the unearned ones

#### Scenario: loading fails

- **WHEN** the badge list request fails
- **THEN** a plain-language message and a retry button are shown, without an error code

---
### Requirement: Badge list shows the collection progress

The badge list header SHALL show the collection progress as a ring: the number of earned badges divided by the number of all active badges, rounded to a whole percentage, and 0% when there are no badges. Searching, filtering and switching the earned status SHALL NOT change it (FR-BADGE-09).

#### Scenario: AC-BADGE-11 collection progress ignores search

- **GIVEN** 11 badges are active and 3 are earned
- **WHEN** the user opens the badge list and then searches for 「跑步」
- **THEN** the collection progress shows 27%, and still shows 27% after the search

---
### Requirement: Badge list switches between grid and list views

The badge list SHALL switch between a grid view and a list view and SHALL open in the grid view. In the list view each badge takes one row; an earned badge shows its earned date and an unearned badge shows 「未獲得」 (FR-BADGE-10).

#### Scenario: AC-BADGE-12 list view shows earned date or not earned

- **GIVEN** 3 badges are active and 1 is earned
- **WHEN** the user opens the badge list and switches to the list view
- **THEN** the list opens in the grid view; after switching, the earned badge shows its earned date and the other 2 show 「未獲得」

---
### Requirement: Badge search filters by name

The badge list SHALL filter badges whose name contains the typed text, ignoring letter case, and SHALL show how many badges match (FR-BADGE-02).

#### Scenario: AC-BADGE-06 search by name

- **WHEN** the user searches for 「跑步」 in the badge list
- **THEN** only badges whose name contains 「跑步」 are shown

#### Scenario: search with no match

- **WHEN** the user searches for text that no badge name contains
- **THEN** an empty result message is shown and the search text stays editable

---
### Requirement: Badge detail card shows condition, progress and earned time

Selecting a badge SHALL open a detail card with its description, its acquisition condition and the current progress as 「current / target unit」; an earned badge SHALL also show its earned time, and an unearned badge SHALL be shown as locked (FR-BADGE-03). The card SHALL be operable with the keyboard and keep focus visible (NFR-COM-06).

#### Scenario: AC-BADGE-04 progress toward a distance badge

- **GIVEN** the user has run 98 km in total and has not earned 「跑步 100 公里」
- **WHEN** the user opens the detail card of 「跑步 100 公里」
- **THEN** the card shows 「98 / 100 公里」

#### Scenario: earned badge shows its earned time

- **WHEN** the user opens the detail card of an earned badge
- **THEN** the card shows the earned date and time and no locked label
