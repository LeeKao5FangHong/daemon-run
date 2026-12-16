## Purpose

Lets users switch the app between light and dark appearance. Provisional until docs/specs/ defines dark mode.

## ADDED Requirements

### Requirement: Dark mode preference (provisional)
The personal preferences section of the settings SHALL have a 「深色模式」 switch with the hint 「開啟後變更為深色模式，預設跟隨瀏覽器」. With no stored choice the app SHALL follow the browser's color scheme. Turning the switch on or off SHALL apply immediately and SHALL be stored in this browser so it still applies on the next visit and after signing in again. The choice SHALL NOT be sent to the backend or follow the account.

#### Scenario: Provisional follow the browser by default
- **GIVEN** no choice is stored and the browser prefers a dark color scheme
- **WHEN** the app opens
- **THEN** the dark appearance is applied and the switch is on

#### Scenario: Provisional turn dark mode on
- **WHEN** the user turns on 「深色模式」
- **THEN** the dark appearance applies immediately and the choice `dark` is stored in `localStorage`

#### Scenario: Provisional the choice survives a new visit
- **GIVEN** the user chose light while the browser prefers dark
- **WHEN** the app is opened again
- **THEN** the light appearance is applied

### Requirement: Dark appearance keeps text readable (provisional)
In the dark appearance pages and cards SHALL use dark blue backgrounds with light text and lines. Text on colored backgrounds (lime, green, yellow, pink, sky, rose, activity colors) SHALL stay dark blue. Face features of the mascot SHALL stay dark blue. Disabled text SHALL use a lighter tint than the light theme's. A hidden record card SHALL be 70% opaque, and the edit history cards SHALL use the same card color as the record list.

#### Scenario: Provisional text on a colored button
- **WHEN** a lime primary button is shown in the dark appearance
- **THEN** its label stays dark blue

#### Scenario: Provisional disabled button text
- **WHEN** a button is disabled in the dark appearance
- **THEN** its text uses the light disabled color rather than the dark blue

#### Scenario: Provisional hidden record card
- **WHEN** a hidden record is listed in the dark appearance
- **THEN** its card is shown at 70% opacity

### Requirement: Dark backgrounds (provisional)
In the dark appearance the sky gradient, mountains, path, grass and flowers SHALL use their night versions, and the recording page SHALL always use the night version.

#### Scenario: Provisional night landscape
- **WHEN** the home page is shown in the dark appearance
- **THEN** the landscape uses the night colors
