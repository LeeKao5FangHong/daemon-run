# sound-playback Specification

## Purpose

Plays background music and sound effects as optional feedback, controlled by two switches stored on the device.

## Requirements

### Requirement: Sound switches in personal preferences
The personal preferences section of the settings SHALL have two independent switches, 「背景音樂」 and 「音效」, that take effect immediately (FR-SND-01). 「背景音樂」 and 「音效」 SHALL both default to on. Both SHALL be stored on this device only. The only other sound switch SHALL be the music button on the home page (FR-SND-12). When 「音效」 is off, no sound effect SHALL play.

#### Scenario: AC-SND-01 defaults on a new device
- **GIVEN** the device is used for the first time and the user is signed in
- **WHEN** the user opens the personal preferences
- **THEN** 「背景音樂」 and 「音效」 are both on

#### Scenario: AC-SND-02 the choice survives a reload
- **GIVEN** the user is in the personal preferences
- **WHEN** the user turns on 「背景音樂」 and reloads the page
- **THEN** 「背景音樂」 is still on and 「音效」 is unaffected

#### Scenario: AC-SND-13 sound effects turned off
- **GIVEN** 「音效」 is off
- **WHEN** the user presses a button, triggers an error and earns a new badge
- **THEN** none of them makes a sound, and the on-screen messages and animations are shown as usual

---
### Requirement: Login music
When background music is on, the login page, the registration flow, the forgot-password flow and, after signing in, every page except the workout timing page, the shop, my character and the wardrobe SHALL loop the login music. Moving between these pages, including entering the home page after signing in, SHALL NOT restart it (FR-SND-02).

#### Scenario: AC-SND-03 music continues from login to registration
- **GIVEN** background music is on for this device and the user is signed out
- **WHEN** the user clicks the login page and then switches to the registration page
- **THEN** the login music plays and continues after the switch without starting over

#### Scenario: AC-SND-15 music continues from login to the home page
- **GIVEN** background music is on and the login page is playing the login music
- **WHEN** the user signs in and enters the home page
- **THEN** the login music continues without starting over

#### Scenario: AC-SND-21 music continues across pages
- **GIVEN** background music is on and the home page is playing the login music
- **WHEN** the user visits activity history, create record, trends, badges, notifications and settings in turn, and then returns to the home page
- **THEN** the login music continues the whole time without starting over

#### Scenario: AC-SND-22 from the home page to a workout
- **GIVEN** background music is on and the home page is playing the login music
- **WHEN** the user starts a workout, passes the location and activity selection pages and enters the workout timing page
- **THEN** the login music continues on the location and activity selection pages, fades out on entering the timing page, and the workout music plays once the countdown ends and timing starts

---
### Requirement: Shop music
When background music is on, the shop, my character and wardrobe pages SHALL loop the shop music, and moving between these pages SHALL NOT restart it (FR-SND-04).

#### Scenario: AC-SND-06 shop music fades when going home
- **GIVEN** background music is on and the user is on the home page
- **WHEN** the user enters the shop and then returns to the home page
- **THEN** the shop music plays on entering; after returning, the shop music fades out and the login music plays

#### Scenario: AC-SND-16 music continues from the shop to the wardrobe
- **GIVEN** background music is on and the shop is playing the shop music
- **WHEN** the user enters the wardrobe
- **THEN** the shop music continues without starting over

---
### Requirement: Music pauses during reward animations
When the animation for an earned badge or a new accessory is shown, the background music SHALL pause, and after the animation is closed it SHALL continue from where it paused (FR-SND-11).

#### Scenario: AC-SND-17 reward animation over music
- **GIVEN** background music is on and the screen is playing background music
- **WHEN** the animation for a new accessory appears and is then closed
- **THEN** the music pauses while the animation is shown, only the badge sound plays, and the music continues from where it paused after closing

---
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

---
### Requirement: Music is downloaded only when enabled
When background music is off, the app SHALL NOT play or download music files (FR-SND-01, NFR-SND-01).

#### Scenario: AC-SND-04 music off
- **GIVEN** background music is off
- **WHEN** the user opens the login page and then the recording screen
- **THEN** there is no music and no music file is downloaded

---
### Requirement: Music fades out and follows app visibility
Switching to a screen with different music or without music SHALL fade the current music out over 1 second. Music SHALL pause when the app goes to the background and SHALL continue when it returns (FR-SND-05).

#### Scenario: AC-SND-07 switch to another app and back
- **GIVEN** background music is on and the recording screen is playing music
- **WHEN** the user switches to another app and comes back
- **THEN** the music stops when leaving and continues after returning

---
### Requirement: Blocked autoplay is silent
When the browser blocks autoplay, the app SHALL NOT show an error and SHALL start the music after the user's first click on the page (FR-SND-06).

#### Scenario: AC-SND-08 autoplay blocked on the login page
- **GIVEN** background music is on and the browser blocks autoplay
- **WHEN** the user opens the login page and then clicks the page
- **THEN** there is no sound and no error message on opening, and the music starts after the click

---
### Requirement: Button sound
When sound effects are on, pressing an enabled button SHALL play the button sound (FR-SND-07). Items in the hamburger menu SHALL count as buttons. Disabled buttons, tabs, switches (including the music button on the home page), other text links and input fields SHALL NOT make a sound. Background music SHALL play at about one third of the sound effect volume so the button sound is not masked (NFR-SND-05). The sound SHALL start within 100 ms of the press (NFR-SND-02).

#### Scenario: AC-SND-09 enabled and disabled buttons
- **GIVEN** sound effects are on
- **WHEN** the user presses one enabled button and one disabled button
- **THEN** the enabled button plays the button sound once and the disabled button makes no sound

#### Scenario: AC-SND-18 hamburger menu item
- **GIVEN** sound effects are on
- **WHEN** the user opens the hamburger menu and selects one of its items
- **THEN** the button sound plays once

---
### Requirement: Error sound
When sound effects are on, showing an error message SHALL play the error sound, and several errors shown at the same time SHALL play it once (FR-SND-08). Every result expressed by sound SHALL also be shown as text or an icon (FR-SND-10).

#### Scenario: AC-SND-10 two field errors at the same time
- **GIVEN** sound effects are on and the profile section is being edited
- **WHEN** the user enters an out-of-range weight and an out-of-range height and saves
- **THEN** both fields show their error text and the error sound plays once

---
### Requirement: Badge sound
When sound effects are on, showing earned badges on the result screen, or the prompt for a new accessory, SHALL play the badge sound, and the badge or accessory SHALL appear 0.8 seconds after the sound starts. With several only the first SHALL play the sound (FR-SND-09). With reduced motion the badge or accessory SHALL fade in and the sound SHALL still play.

#### Scenario: AC-SND-11 two badges from one record
- **GIVEN** sound effects are on and one record earns two badges
- **WHEN** the user saves the record
- **THEN** the first badge appears 0.8 seconds after the sound starts, and no badge sound plays when the second badge is shown

#### Scenario: AC-SND-12 reduced motion
- **GIVEN** sound effects are on and the system has reduced motion enabled
- **WHEN** the user earns a new badge
- **THEN** the badge fades in and the badge sound plays as usual

---
### Requirement: Sound failures never affect the app
When a sound file fails to load or play, the app SHALL NOT show an error and SHALL NOT affect any operation (NFR-SND-03).

#### Scenario: AC-SND-14 sound file cannot be loaded
- **GIVEN** sound effects are on and the sound file cannot be loaded
- **WHEN** the user presses the save button
- **THEN** the save completes as usual with no error message

---
### Requirement: Music button on the home page
The home page SHALL show a music note button to the left of the notification bell, on phones and on desktop, that turns background music on or off immediately. It SHALL be the same setting as 「背景音樂」 in the personal preferences, and SHALL NOT affect sound effects (FR-SND-12). When background music is off, the icon SHALL be a music note with a slash. The button SHALL be operable with the keyboard and SHALL expose its name and on/off state (NFR-COM-06). No other page SHALL show this button.

#### Scenario: AC-SND-19 turn music off from the home page
- **GIVEN** background music is on and the home page is playing music
- **WHEN** the user presses the music button on the home page and then opens the personal preferences
- **THEN** the music stops immediately, the icon changes to a music note with a slash, 「背景音樂」 in the settings is off and 「音效」 is unaffected

#### Scenario: AC-SND-20 turn music on from the home page
- **GIVEN** background music is off and the user is on the home page
- **WHEN** the user presses the music button and reloads the page
- **THEN** the music starts playing, and background music is still on after the reload
