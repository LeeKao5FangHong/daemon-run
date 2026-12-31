## MODIFIED Requirements

### Requirement: Location source and track points

The system SHALL read positions through a location source interface with three implementations: the browser `watchPosition`, a GPX replay enabled by URL parameter with a speed factor only where test tools are enabled (NFR-COM-14), and a fake source for tests. Each stored point SHALL be rounded to 7 decimal places for latitude and longitude, 1 for altitude and accuracy, and 2 for speed (NFR-REC-06). While paused, no point SHALL be recorded, and the distance between the last point before a pause and the first point after it SHALL NOT be counted (FR-REC-17).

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

#### Scenario: NFR-COM-14 the replay parameter is ignored while test tools are disabled

- **WHEN** test tools are disabled and the recording is opened with `?replay=sample-run&speed=10`, or a replay was remembered earlier in the same browser tab
- **THEN** positions come from the browser `watchPosition`
