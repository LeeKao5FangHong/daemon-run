## Purpose

Records a GPS workout in the browser: tracks positions from a pluggable location source, shows live stats, detects idle and the 12-hour limit, keeps the recording on the device, and uploads it once when the workout ends.

## ADDED Requirements

### Requirement: Location source and track points

The system SHALL read positions through a location source interface with three implementations: the browser `watchPosition`, a GPX replay enabled only in development and demo builds by URL parameter with a speed factor, and a fake source for tests. Each stored point SHALL be rounded to 7 decimal places for latitude and longitude, 1 for altitude and accuracy, and 2 for speed (NFR-REC-06). While paused, no point SHALL be recorded, and the distance between the last point before a pause and the first point after it SHALL NOT be counted (FR-REC-17).

#### Scenario: AC-REC-19 pauses are uploaded and paused movement is not counted

- **WHEN** a 40-minute walk is paused twice for 5 minutes each, the user walks 200 m during the pauses, and the recording is ended
- **THEN** the upload has two `pauses`, contains no point inside a pause, and the live distance excludes the 200 m

##### Example: rounding

| Field | Input | Stored |
| ----- | ----- | ------ |
| lat | 25.03412345678 | 25.0341235 |
| altM | 12.345 | 12.3 |
| hAccM | 4.06 | 4.1 |
| speedMps | 2.3456 | 2.35 |

### Requirement: Live stats without calories

The live screen SHALL show elapsed time, distance, pace (walk and run) or speed (ride), and ascent, and SHALL NOT show calories; ascent SHALL show 「—」 when the device provides no altitude (FR-REC-08). The screen SHALL be kept awake while recording (FR-REC-09).

#### Scenario: AC-REC-15 no altitude shows a dash and no calories

- **WHEN** a run is being recorded and the device provides no altitude
- **THEN** the screen shows time, distance and pace, ascent shows 「—」, and no calories are shown

### Requirement: Signal lost notice

The live screen SHALL show a GPS signal lost notice while no point has arrived for 30 seconds or more, or the latest point's horizontal accuracy is worse than 50 m, and the timer SHALL keep running (FR-REC-11).

#### Scenario: FR-REC-11 thirty seconds without a point shows the notice

- **WHEN** a GPS recording receives no point for 30 seconds
- **THEN** the signal lost notice is shown and the elapsed time keeps increasing

### Requirement: Idle prompt and automatic end

Using the time `t` of the points, when speed stays below 1.5 km/h or the position does not move for 30 continuous minutes, the live screen SHALL ask with a dialog whether the user is still exercising and keep recording; after 60 continuous minutes the recording SHALL end automatically with `endReason = idle_auto` and `endedAt` equal to the time idle started (FR-REC-10, FR-REC-19). When 12 hours have passed since the start, the recording SHALL end automatically with `endReason = max_duration` and `endedAt` 12 hours after the start (FR-REC-22).

#### Scenario: AC-REC-16 thirty idle minutes ask and keep recording

- **WHEN** a GPS recording stays in place for 30 minutes
- **THEN** a dialog asks whether the user is still exercising and the recording continues

#### Scenario: AC-REC-08 sixty idle minutes end the recording

- **WHEN** a GPS recording stays in place for 60 minutes
- **THEN** the recording ends, its end time is the time idle started, and the uploaded `endReason` is `idle_auto`

#### Scenario: AC-REC-25 twelve hours end the recording

- **WHEN** a GPS recording keeps moving until 12 hours after the start
- **THEN** the recording ends, its end time is 12 hours after the start, and `endReason` is `max_duration`

### Requirement: Recording store on the device

When a GPS recording starts, the system SHALL create its id with `crypto.randomUUID()`, call `navigator.storage.persist()`, and save it through a RecordingStore interface whose production implementation uses IndexedDB without extra packages. New points SHALL be appended as a new chunk every 30 seconds without rewriting earlier chunks. After the tab is closed and the app is opened again, the recording SHALL resume with at most the last 30 seconds of track lost (NFR-REC-04).

#### Scenario: AC-REC-27 closed tab resumes the recording

- **WHEN** a GPS recording has run for 20 minutes and the tab is closed by the system, then the app is opened again
- **THEN** the recording resumes and the lost track is no more than the last 30 seconds

### Requirement: Upload once at the end and retry

Ending a GPS recording SHALL send the whole track, `pauses` and `endReason` once to `POST /api/v1/activities/gps`; nothing SHALL be sent while recording (FR-REC-16). The stored recording SHALL be deleted only after the server returns success. A failed upload SHALL keep the stored recording; when the app starts it SHALL retry every unsent recording with the same id and show 「有 N 筆紀錄尚未上傳」 (FR-REC-21, FR-REC-23).

#### Scenario: AC-REC-18 one upload when the recording ends

- **WHEN** a GPS recording runs for 20 minutes and the user presses end
- **THEN** no upload is sent while recording, exactly one upload is sent after ending, and the result screen is shown

#### Scenario: AC-REC-24 retry sends the same id

- **WHEN** the upload of an ended GPS recording fails and is retried
- **THEN** the retry sends the same id as the first attempt

#### Scenario: AC-REC-26 unsent recording is retried at app start

- **WHEN** an upload failed because there was no network, and the app is opened again with network
- **THEN** 「有 1 筆紀錄尚未上傳」 is shown, the recording is uploaded automatically, and the stored recording is deleted only after the server returns success

### Requirement: Give up, short recordings and denied permission

Giving up after confirmation SHALL delete only the stored recording, send no request to the backend and return to the home page (FR-REC-20). Ending before 10 minutes SHALL offer 「繼續紀錄」 or 「捨棄」; discarding deletes the stored recording without uploading (FR-REC-04). When location permission is denied, the system SHALL explain how to enable it and offer 「只計時」 and 「改用手動輸入」 (FR-REC-12).

#### Scenario: AC-REC-07 give up deletes the stored recording

- **WHEN** the user gives up a GPS recording and confirms
- **THEN** the stored recording is deleted, no request is sent to the backend, and the home page is shown

#### Scenario: AC-REC-17 discard an 8-minute recording

- **WHEN** a GPS recording has run for 8 minutes, the user presses end and chooses 「捨棄」
- **THEN** 「繼續紀錄」 and 「捨棄」 are offered first, and after discarding the stored recording is deleted and nothing is uploaded

#### Scenario: AC-REC-09 denied permission offers timer only and manual entry

- **WHEN** location is not yet allowed and the user starts a GPS recording and denies the permission
- **THEN** the explanation and the buttons 「只計時」 and 「改用手動輸入」 are shown
