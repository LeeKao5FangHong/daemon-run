## ADDED Requirements

### Requirement: Mobile history header offers notifications and the menu
The history list page SHALL show a notification button and a menu button in its mobile header, keeping the back action (NFR-COM-05, NFR-COM-06). The recently deleted page and, on a narrow screen, the record detail page SHALL show the same buttons in the same position. The create page SHALL NOT add them. The menu SHALL list 「最近刪除」 at its bottom on the history list and recently deleted pages, and 「編修紀錄」 at its bottom on the detail page.

#### Scenario: NFR-COM-05 open the menu from the history list
- **WHEN** the history list is opened on a narrow screen and the menu button is activated
- **THEN** the menu drawer opens

#### Scenario: NFR-COM-05 open notifications from the history list
- **WHEN** the notification button on the mobile history list is activated
- **THEN** the notifications page opens

### Requirement: Record list date sections
The history list page and the recently deleted page SHALL group records under date headings: 「今天」, 「昨天」, and the date for anything earlier.

#### Scenario: AC-HIST-12 date headings
- **WHEN** records from today, yesterday and earlier are listed in the default order
- **THEN** they appear under 「今天」, 「昨天」 and their dates
