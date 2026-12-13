## Purpose

Actions on the record detail page and the layout shared by the record pages. It documents behavior already implemented with sample data.

## ADDED Requirements

### Requirement: Detail page can delete and edit
The system SHALL delete only after confirmation and SHALL switch to the edit form in place (FR-DTL-05, FR-EDIT-08).

#### Scenario: leave editing
- **WHEN** the user presses back while editing
- **THEN** only the edit form closes

### Requirement: Detail data can be copied and shared
The system SHALL copy the required statistics on tap, share to other apps or copy the link, and open printing for PDF.

#### Scenario: sharing unsupported
- **WHEN** the browser cannot share
- **THEN** only 「複製連結」 is offered

### Requirement: Records with a track show a route map
The system SHALL show a route map for records with a track and none for manual records (FR-DTL-06).

#### Scenario: tiles fail to load
- **WHEN** every map tile fails
- **THEN** 「載入失敗」 is shown in the map frame

### Requirement: Record pages adapt to screen size
The system SHALL show detail and create pages full screen on mobile and as a dialog over the list on desktop, each with a shared title row and back button, with mountain and cloud scenery on mobile (NFR-COM-05).

#### Scenario: close the desktop dialog
- **WHEN** the user clicks outside the dialog
- **THEN** the list returns with its parameters
