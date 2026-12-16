## ADDED Requirements

### Requirement: GPS recordings are uploaded once when they end

The system SHALL provide `POST /api/v1/activities/gps` for a signed-in user to upload one ended web GPS recording in a single request: the client-generated `id` (a UUID from `crypto.randomUUID()`), the activity type, `startedAt`, `endedAt`, `endReason` (`manual`, `idle_auto` or `max_duration`), `pauses` (an array of `{ from, to }` epoch milliseconds, empty when there was no pause) and the columnar track; title, mood and tags are optional as in manual entry (FR-REC-16, FR-REC-21). The system SHALL create the activity with `source = web_gps`, store the pauses and the end reason, compute it with the stored pauses so that no segment overlaps a pause and no distance is counted between the last point before and the first point after a pause, and set `movingSec` to the elapsed time minus pauses and idle segments (FR-REC-17). The system SHALL round the stored track to 7 decimals for latitude and longitude, 1 decimal for altitude and accuracy and 2 decimals for speed (NFR-REC-06). The system SHALL NOT store anything for a recording before this upload (FR-REC-16). Signal gaps SHALL be detected by the computation from the uploaded track (FR-REC-18). A one-hour track of about 3,600 points SHALL be answered within 3 seconds (NFR-REC-01).

#### Scenario: AC-REC-18 ending a recording sends one upload that creates the record

- **WHEN** a signed-in user uploads a 20-minute GPS recording that ended manually
- **THEN** the response is 200 with the new activity id, which equals the uploaded `id`, and its calories
- **AND** the user's activity list contains exactly one new record with source `web_gps` and end reason `manual`

#### Scenario: AC-REC-19 two 5-minute pauses are stored and excluded from moving time and distance

- **WHEN** a 40-minute walk is uploaded with two pauses of 5 minutes each and no points inside the pauses, the user having walked 200 meters during the pauses
- **THEN** the stored `pauses` has two entries
- **AND** `movingSec` is at most 30 minutes (40 minutes minus 10 minutes of pauses, minus idle segments)
- **AND** the distance excludes the 200 meters between the point before and the point after each pause

#### Scenario: AC-REC-21 a 2-minute gap is signal_lost at MET 8.0 and a 25-second gap is not

- **WHEN** a user weighing 60 kg uploads a run track with one 2-minute gap without points and another 25-second gap
- **THEN** the 2-minute gap is a `signal_lost` segment with no distance, computed at MET 8.0
- **AND** the 25-second gap is not marked `signal_lost`

#### Scenario: AC-REC-22 three minutes of 80-meter accuracy points are signal_lost

- **WHEN** an uploaded track has 3 consecutive minutes of points with horizontal accuracy 80 meters
- **THEN** that part is a `signal_lost` segment with no distance

#### Scenario: AC-REC-08 an idle auto-ended upload ends at the start of idling

- **WHEN** a recording is uploaded with `endReason = idle_auto` and `endedAt` equal to the time idling started, with points recorded after that time
- **THEN** the activity is created with end reason `idle_auto` and its end time is the uploaded `endedAt`

#### Scenario: AC-REC-25 a 12-hour recording ended at the maximum duration is accepted

- **WHEN** a recording is uploaded with `endReason = max_duration` and `endedAt` exactly 12 hours after `startedAt`
- **THEN** the activity is created with end reason `max_duration` and an elapsed time of 12 hours

#### Scenario: NFR-REC-01 a one-hour track of 3,600 points is answered within 3 seconds

- **WHEN** a one-hour recording with one point per second is uploaded
- **THEN** the response is 200 within 3 seconds

##### Example: rounding of the stored track (NFR-REC-06)

| Field | Uploaded | Stored |
| ----- | -------- | ------ |
| lat | 25.033964812 | 25.0339648 |
| lon | 121.564468049 | 121.564468 |
| altM | 12.345 | 12.3 |
| hAccM | 4.86 | 4.9 |
| speedMps | 2.4567 | 2.46 |

### Requirement: Re-uploading the same GPS recording id returns the existing record

The system SHALL treat the uploaded `id` as the activity id. When the signed-in user uploads an `id` that already belongs to one of their GPS activities that is not deleted, the system SHALL return that activity's id, current version and calories with status 200, SHALL NOT create a second activity and SHALL NOT return `possible_duplicate`; time overlap with other activities SHALL NOT be checked for GPS uploads (FR-REC-21). When the `id` already belongs to another user, the system SHALL return `not_found` and SHALL NOT reveal that the id exists (NFR-COM-02).

#### Scenario: AC-REC-24 re-uploading the same id after a timeout returns the same record

- **WHEN** a user uploads a GPS recording and then uploads the same `id` again
- **THEN** both responses are 200 with the same activity id and calories
- **AND** the server has only one activity with that id and no `possible_duplicate` error is returned

#### Scenario: NFR-COM-02 an id used by another user returns not_found

- **WHEN** a user uploads a GPS recording whose `id` already belongs to another user's activity
- **THEN** the response is 404 `not_found` and no activity is created or changed

### Requirement: Invalid GPS uploads are rejected without creating a record

The system SHALL reject an upload and create no activity when any of the following holds: the time from `startedAt` to `endedAt` minus pauses is under 10 minutes, with `duration_too_short` (FR-REC-04); the time from `startedAt` to `endedAt` exceeds 12 hours (FR-REC-22); a pause has `to` not after `from`, two pauses overlap, or a pause lies outside `[startedAt, endedAt]` (FR-REC-17); `endReason` is `idle_auto` and `endedAt` is later than the last track point (FR-REC-19); or the track has fewer than 2 points, columns of different lengths or times that decrease. Except for the duration error, these SHALL return `invalid_request`.

#### Scenario: AC-REC-20 overlapping pauses or a pause outside the recording are rejected

- **WHEN** a user uploads a recording whose two pauses overlap, and another whose pause extends past `endedAt`
- **THEN** both responses are 400 `invalid_request` and no activity is created

#### Scenario: AC-REC-23 an idle auto-ended upload ending after the last point is rejected

- **WHEN** a recording is uploaded with `endReason = idle_auto` and `endedAt` later than the last track point
- **THEN** the response is 400 `invalid_request` and no activity is created

#### Scenario: AC-REC-25 a recording longer than 12 hours is rejected

- **WHEN** a recording is uploaded whose `endedAt` is more than 12 hours after `startedAt`
- **THEN** the response is 400 `invalid_request` and no activity is created

#### Scenario: FR-REC-04 a recording under 10 minutes is not stored

- **WHEN** a recording of 8 minutes is uploaded, or a recording of 15 minutes with 6 minutes of pauses
- **THEN** the response is 422 `duration_too_short` and no activity is created

### Requirement: Recomputation keeps the stored pauses

When an activity with stored pauses is recomputed because it or an activity on the same day was edited, hidden, unhidden, deleted or restored, the system SHALL pass the stored pauses to the computation, so the recomputed segments still exclude the paused periods (FR-REC-17, NFR-COM-12).

#### Scenario: AC-REC-19 changing the type of a paused walk keeps the pauses excluded

- **WHEN** the type of an uploaded GPS walk with two 5-minute pauses is changed to run, triggering recomputation
- **THEN** no segment of the new snapshot overlaps either pause
