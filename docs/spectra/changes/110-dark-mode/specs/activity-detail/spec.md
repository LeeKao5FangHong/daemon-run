## ADDED Requirements

### Requirement: Hidden records are labeled on the detail page (provisional)
The record detail page SHALL show a 「已隱藏」 tag to the left of the 「已編輯」 tag when the record is hidden, and SHALL NOT show it when the record is not hidden (related to AC-EDIT-05).

#### Scenario: Provisional hidden record
- **GIVEN** a record that is hidden and edited
- **WHEN** its detail page is shown
- **THEN** 「已隱藏」 appears before 「已編輯」

#### Scenario: Provisional visible record
- **GIVEN** a record that is not hidden
- **WHEN** its detail page is shown
- **THEN** no 「已隱藏」 tag is shown
