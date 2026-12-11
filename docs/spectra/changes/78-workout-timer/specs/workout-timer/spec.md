## Purpose

Workout timer lets a signed-in user pick run, ride or walk, time the session without GPS, and finish it on a result screen. GPS states are mock screens and the session is not saved.

## ADDED Requirements

### Requirement: Activity selection

The page at /workout/select SHALL offer run, ride and walk, each with its name and a one-sentence description (issue #78).

#### Scenario: choosing a type opens its timer

- **WHEN** the user activates the card for one of the three types
- **THEN** the timer page for that type opens on the ready screen and does not count yet

#### Scenario: unknown type

- **WHEN** a timer address carries a type other than run, ride or walk
- **THEN** the selection page is shown

### Requirement: Timing with pause and resume

The timer page SHALL show the activity type, the elapsed time updated every second and the status. Paused time SHALL NOT count (issue #78, recording.md 紀錄方式).

#### Scenario: pause and resume

- **WHEN** the user pauses and later resumes
- **THEN** the elapsed time stays frozen while paused and continues from that value afterwards

##### Example: one pause

- **GIVEN** timing starts at 10:00:00
- **WHEN** the user pauses at 10:05:00, resumes at 10:08:00 and the clock reads 10:10:00
- **THEN** the elapsed time is 00:07:00

### Requirement: Time-of-day background

The timer page SHALL pick its background from the browser's local time, lower bound included and upper bound excluded (issue #78).

#### Scenario: period boundaries

- **WHEN** the timer page is open at a given local time
- **THEN** the background of the matching period is shown

##### Example: boundaries

| Local time | Period |
| ---------- | ------ |
| 06:59      | night  |
| 07:00      | day    |
| 15:29      | day    |
| 15:30      | dusk   |
| 18:59      | dusk   |
| 19:00      | night  |

### Requirement: Live data by recording mode

A session without GPS SHALL hide the whole data area. A session in GPS mode SHALL show distance, pace or speed and ascent as 「—」 until location data exists (no made-up numbers). Calories SHALL NOT be shown on the timer page (issue #78 decision, #80 decision 13).

#### Scenario: timing only

- **WHEN** the session was started without GPS
- **THEN** no data area is shown, and a notice says the record is timing only and needs manual entry at the end

#### Scenario: GPS mode

- **WHEN** the session was started in GPS mode
- **THEN** distance, pace or speed and ascent are shown as 「—」 and no calorie value appears

#### Scenario: signal notice

- **WHEN** a GPS mode session starts
- **THEN** a stable signal shows a GPS-in-use notice, and a session started with weak accuracy shows the GPS-lost notice

### Requirement: Mock location screens before start

Starting from the home page SHALL open /workout/gps: a permission screen first, then a searching screen that SHALL NOT advance on its own. Activity selection SHALL follow the location step. Development builds SHALL offer buttons that simulate a stable, weak or failed signal.

#### Scenario: permission

- **WHEN** the user allows location on the permission screen
- **THEN** the searching screen appears and stays until the user or a test button changes it

#### Scenario: permission postponed or signal failed

- **WHEN** the user chooses later, or the failed state is simulated
- **THEN** the screen explains that GPS recording is unavailable and offers settings (simulated: back to searching) and manual entry, which continues to activity selection as a session without GPS (distance is filled in on the create page when it is settled)

#### Scenario: stable signal

- **WHEN** the stable state is simulated
- **THEN** a stable screen offers continue, which opens activity selection

#### Scenario: weak signal

- **WHEN** the weak state is simulated
- **THEN** a weak-accuracy sheet offers to keep waiting or to start anyway

#### Scenario: cancel while searching

- **WHEN** the user presses cancel on the searching screen
- **THEN** a dialog offers to keep waiting or to start without GPS

##### Example: start without GPS

- **GIVEN** the dialog is open
- **WHEN** the user chooses to start directly
- **THEN** the ready screen appears and a timing-only notice is shown after starting

### Requirement: End flow and result screen

Ending SHALL ask for confirmation and then open the result screen. A session started without GPS or with a stable signal SHALL first open manual entry, prefilled with type, duration, start and end time, when settled, and the result screen SHALL then show the created record.

#### Scenario: short session

- **WHEN** the user ends a session shorter than 10 minutes
- **THEN** without asking whether to end, a dialog offers to keep recording or discard, and discarding asks once more before returning to the home page without a result screen

##### Example: eight minutes

- **GIVEN** a session of 00:08:00
- **WHEN** the user chooses to end
- **THEN** the short-session dialog appears

#### Scenario: settle without GPS

- **WHEN** the user settles a session that was started without GPS
- **THEN** the manual entry page opens prefilled, and after creating the record the result screen shows that record

##### Example: ten minutes and 2.5 km

- **GIVEN** a run of 00:10:00 started without GPS
- **WHEN** the user settles, enters 2.5 km and creates the record
- **THEN** the result screen shows 2.50 km and 10:00

#### Scenario: give up

- **WHEN** the user confirms giving up a session of any length
- **THEN** nothing is saved and the home page opens without a result screen

### Requirement: Screen stays on

From the countdown until the result screen the page SHALL request a screen wake lock and request it again when the page becomes visible. Without browser support the countdown SHALL ask the user to keep the screen on (FR-REC-09).

#### Scenario: unsupported browser

- **WHEN** the browser has no wake lock support
- **THEN** the countdown shows「請保持螢幕開啟」and timing works as usual

### Requirement: Warning before leaving a running session

While a session is on the timer page, recording or paused, leaving through back, in-app navigation, reload or tab close SHALL first show a browser confirmation (issue #78). The result screen SHALL NOT show it.

#### Scenario: stay on the page

- **WHEN** the user tries to go back during a session and cancels the confirmation
- **THEN** the timer page stays and the session continues with its elapsed time

##### Example: cancel back at five minutes

- **GIVEN** a recording session with 00:05:00 elapsed
- **WHEN** the user presses back and cancels the confirmation
- **THEN** the timer page stays and the elapsed time keeps counting from 00:05:00

#### Scenario: reload during a session

- **WHEN** the browser is about to unload the timer page
- **THEN** the page requests the browser's leave confirmation

##### Example: paused session

- **GIVEN** a paused session
- **WHEN** a beforeunload event is dispatched
- **THEN** the event's default is prevented

#### Scenario: leaving the result screen

- **WHEN** the session has reached the result screen and the user goes home
- **THEN** no confirmation is requested

##### Example: back home

- **GIVEN** the result screen of a run
- **WHEN** the user activates the home link
- **THEN** the home page opens without a confirmation

### Requirement: Minimum duration on manual creation

The create form SHALL refuse to save a record shorter than 10 minutes (FR-REC-04).

#### Scenario: AC-REC-02 eight minutes

- **WHEN** the duration in the manual entry form is 8 minutes
- **THEN** the message「未滿 10 分鐘，無法儲存」is shown and the record cannot be saved

### Requirement: Accessible and mobile friendly timer

Selection and timer pages SHALL be keyboard operable with visible focus, SHALL convey recording or paused status by text and not by colour alone (NFR-COM-06), and SHALL fit a 360 px wide screen without horizontal scrolling (NFR-COM-05).

#### Scenario: status is readable without colour

- **WHEN** the session is paused
- **THEN** the text「已暫停」is shown and the resume button is reachable by keyboard
