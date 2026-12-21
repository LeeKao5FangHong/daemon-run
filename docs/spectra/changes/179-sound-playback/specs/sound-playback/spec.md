## Purpose

Plays background music and sound effects as optional feedback, controlled by two switches stored on the device.

## ADDED Requirements

### Requirement: Sound switches in personal preferences
The personal preferences section of the settings SHALL have two independent switches, 「背景音樂」 and 「音效」, that take effect immediately (FR-SND-01). 「背景音樂」 SHALL default to off and 「音效」 SHALL default to on. Both SHALL be stored on this device only. No other screen SHALL show a sound switch. When 「音效」 is off, no sound effect SHALL play.

#### Scenario: AC-SND-01 defaults on a new device
- **GIVEN** the device is used for the first time and the user is signed in
- **WHEN** the user opens the personal preferences
- **THEN** 「背景音樂」 is off and 「音效」 is on

#### Scenario: AC-SND-02 the choice survives a reload
- **GIVEN** the user is in the personal preferences
- **WHEN** the user turns on 「背景音樂」 and reloads the page
- **THEN** 「背景音樂」 is still on and 「音效」 is unaffected

#### Scenario: AC-SND-13 sound effects turned off
- **GIVEN** 「音效」 is off
- **WHEN** the user presses a button, triggers an error and earns a new badge
- **THEN** none of them makes a sound, and the on-screen messages and animations are shown as usual

### Requirement: Login music
When background music is on, the login page and the registration flow SHALL loop the login music, and moving between these pages SHALL NOT restart it (FR-SND-02).

#### Scenario: AC-SND-03 music continues from login to registration
- **GIVEN** background music is on for this device and the user is signed out
- **WHEN** the user clicks the login page and then switches to the registration page
- **THEN** the login music plays and continues after the switch without starting over

### Requirement: Workout music
When background music is on, the recording screen SHALL loop the workout music while a workout is being timed, with GPS recording or with the timer only, by day and by night. Pausing the workout SHALL pause the music and resuming SHALL continue it (FR-SND-03).

#### Scenario: AC-SND-05 pause and resume a workout
- **GIVEN** background music is on and a GPS recording is in progress
- **WHEN** the user presses pause and then resume
- **THEN** the music stops on pause and continues from where it stopped on resume

##### Example: recording modes
| Mode | Music while timing | Music while paused |
| ---- | ------------------ | ------------------ |
| GPS recording | plays | paused |
| Timer only (location off) | plays | paused |

### Requirement: Music is downloaded only when enabled
When background music is off, the app SHALL NOT play or download music files (FR-SND-01, NFR-SND-01).

#### Scenario: AC-SND-04 music off
- **GIVEN** background music is off
- **WHEN** the user opens the login page and then the recording screen
- **THEN** there is no music and no music file is downloaded

### Requirement: Music fades out and follows app visibility
Leaving a screen with background music SHALL fade the music out over 1 second. Music SHALL pause when the app goes to the background and SHALL continue when it returns (FR-SND-05).

#### Scenario: AC-SND-07 switch to another app and back
- **GIVEN** background music is on and the recording screen is playing music
- **WHEN** the user switches to another app and comes back
- **THEN** the music stops when leaving and continues after returning

### Requirement: Blocked autoplay is silent
When the browser blocks autoplay, the app SHALL NOT show an error and SHALL start the music after the user's first click on the page (FR-SND-06).

#### Scenario: AC-SND-08 autoplay blocked on the login page
- **GIVEN** background music is on and the browser blocks autoplay
- **WHEN** the user opens the login page and then clicks the page
- **THEN** there is no sound and no error message on opening, and the music starts after the click

### Requirement: Button sound
When sound effects are on, pressing an enabled button SHALL play the button sound (FR-SND-07). Disabled buttons, tabs, switches, text links and input fields SHALL NOT make a sound. The sound SHALL start within 100 ms of the press (NFR-SND-02).

#### Scenario: AC-SND-09 enabled and disabled buttons
- **GIVEN** sound effects are on
- **WHEN** the user presses one enabled button and one disabled button
- **THEN** the enabled button plays the button sound once and the disabled button makes no sound

### Requirement: Error sound
When sound effects are on, showing an error message SHALL play the error sound, and several errors shown at the same time SHALL play it once (FR-SND-08). Every result expressed by sound SHALL also be shown as text or an icon (FR-SND-10).

#### Scenario: AC-SND-10 two field errors at the same time
- **GIVEN** sound effects are on and the profile section is being edited
- **WHEN** the user enters an out-of-range weight and an out-of-range height and saves
- **THEN** both fields show their error text and the error sound plays once

### Requirement: Badge sound
When sound effects are on, showing earned badges on the result screen SHALL play the badge sound, and the badge SHALL appear 0.8 seconds after the sound starts. With several badges only the first SHALL play the sound (FR-SND-09). With reduced motion the badge SHALL fade in and the sound SHALL still play.

#### Scenario: AC-SND-11 two badges from one record
- **GIVEN** sound effects are on and one record earns two badges
- **WHEN** the user saves the record
- **THEN** the first badge appears 0.8 seconds after the sound starts, and no badge sound plays when the second badge is shown

#### Scenario: AC-SND-12 reduced motion
- **GIVEN** sound effects are on and the system has reduced motion enabled
- **WHEN** the user earns a new badge
- **THEN** the badge fades in and the badge sound plays as usual

### Requirement: Sound failures never affect the app
When a sound file fails to load or play, the app SHALL NOT show an error and SHALL NOT affect any operation (NFR-SND-03).

#### Scenario: AC-SND-14 sound file cannot be loaded
- **GIVEN** sound effects are on and the sound file cannot be loaded
- **WHEN** the user presses the save button
- **THEN** the save completes as usual with no error message
