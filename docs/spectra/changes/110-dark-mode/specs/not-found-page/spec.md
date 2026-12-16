## Purpose

Shows a friendly page when the address does not exist. Provisional until docs/specs/ defines it.

## ADDED Requirements

### Requirement: Not found page (provisional)
An address that matches no route SHALL show a page with a static illustration of the mascot tripping over stones, the number 「404」, the title 「找不到這個頁面」, the text 「網址可能打錯了，或這個頁面已經不存在」 and a 「回首頁」 button. The page SHALL be shown whether or not the user is signed in and SHALL NOT redirect away. The illustration SHALL NOT be animated.

#### Scenario: Provisional signed out
- **GIVEN** the user is signed out
- **WHEN** the address `/not-exist` is opened
- **THEN** the not found page is shown and the address stays `/not-exist`

#### Scenario: Provisional signed in back to home
- **GIVEN** the user is signed in
- **WHEN** an unknown address is opened and 「回首頁」 is activated
- **THEN** the app navigates to `/`
