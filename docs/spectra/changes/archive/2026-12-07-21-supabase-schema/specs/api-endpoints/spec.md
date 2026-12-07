## Purpose

Define the backend endpoints that create, edit, hide, delete and restore activities, read trend aggregates, and request or cancel account deletion. It also defines the read endpoints for activities, profile, notifications and badges. Frontend features call all of them under /api/v1 through their api.ts interfaces, so validation, error codes and recomputation behave the same for every caller.

## ADDED Requirements

### Requirement: Activity write endpoints validate input and reject invalid records

The create-manual-activity and import-gpx endpoints SHALL reject a record whose duration is under 10 minutes (FR-REC-04). The import-gpx endpoint SHALL accept only GPX (XML) files up to 20 MB, SHALL reject files that are not GPX, are malformed, or contain external entity references, and SHALL create no record when rejecting (FR-REC-02, NFR-REC-03). Every rejection SHALL return an error with a stable error code.

#### Scenario: AC-REC-02 manual entry of 8 minutes is rejected

- **WHEN** the manual entry form is submitted with a duration of 8 minutes
- **THEN** the endpoint returns error code duration_too_short and no activity row is created

#### Scenario: AC-REC-04 invalid uploads are rejected without creating a record

- **WHEN** a .jpg file, a corrupted GPX file, and a 25 MB file are each uploaded on the import page
- **THEN** each upload returns its matching error and no activity row is created

##### Example: upload rejections

| Upload | Error code | Activity rows created |
| --- | --- | --- |
| photo.jpg | invalid_file_type | 0 |
| corrupted GPX (truncated XML) | invalid_gpx | 0 |
| 25 MB GPX | file_too_large | 0 |
| GPX containing a DOCTYPE with an external entity | invalid_gpx | 0 |

### Requirement: GPX import preserves the file time range and warns about duplicates

The import-gpx endpoint SHALL parse the track points after the user selects the activity type, SHALL store the start time and duration taken from the file (FR-REC-02), and SHALL warn about a possible duplicate when the imported time range overlaps an existing, not-deleted activity of the same user, creating the record only after the caller confirms (FR-REC-03).

#### Scenario: AC-REC-03 a 45-minute GPX keeps its start time and duration

- **WHEN** a 45-minute GPX file is imported as a run
- **THEN** the created activity's start time and duration equal those in the file

#### Scenario: AC-REC-06 re-importing the same file warns about a possible duplicate

- **WHEN** a GPX file that was already imported is imported again
- **THEN** the endpoint returns error code possible_duplicate without creating a record, and a second call with the confirmation flag creates the record

### Requirement: Activity edits are validated, logged and recomputed

The update-activity endpoint SHALL allow changing the activity type and note for every record, and start time, duration, distance and ascent only for manual records (FR-EDIT-01, FR-EDIT-02, FR-EDIT-03). It SHALL reject an edit that leaves the record under 10 minutes (FR-EDIT-04), SHALL write an ActivityEdit row with each changed field's before and after values (FR-EDIT-05), SHALL recompute the record and the later records of the same local day, update the DailySummary, and call the badge evaluation hook (FR-EDIT-06, FR-EFF-04), and SHALL reject a save based on an outdated version of the record (NFR-EDIT-02).

#### Scenario: AC-EDIT-01 changing the type is recomputed and logged

- **WHEN** a walk record with a GPS track has its type changed to run and saved
- **THEN** a new snapshot with reason edit is created, editedAt is set, and an ActivityEdit row records type before walk and after run

#### Scenario: AC-EDIT-02 track-derived fields are read-only

- **WHEN** an update for a GPS or imported record includes a new distance or ascent
- **THEN** the endpoint returns error code field_read_only and the record is unchanged

#### Scenario: AC-EDIT-03 shortening a manual record under 10 minutes is rejected

- **WHEN** a 30-minute manual record has its duration changed to 5 minutes and saved
- **THEN** the endpoint returns error code duration_too_short and the record is unchanged

#### Scenario: AC-EDIT-04 editing the earlier record updates the same day

- **WHEN** two records exist on the same day and the earlier one's duration is changed
- **THEN** the later record gets a new snapshot with reason recompute, the day's DailySummary kcal equals the sum of both records' new kcal, and the badge evaluation hook is called

#### Scenario: AC-EDIT-08 a save based on an outdated version is rejected

- **WHEN** two tabs open the same record for editing and save one after the other
- **THEN** the later save returns error code conflict and the earlier change is kept

### Requirement: Hide, delete and restore keep aggregates consistent

The hide, unhide, delete and restore endpoints SHALL update the record's hidden or deletedAt state, SHALL recompute the later records of the same local day in start-time order, and SHALL update the DailySummary of that local day so it excludes hidden and deleted records (FR-EFF-04). Unhide and restore recompute the same way as hide and delete, because the daily soft cap depends on which records count toward the day. The endpoints SHALL exclude hidden and deleted records from trends and personal records (FR-EDIT-07, FR-EDIT-08). A record deleted 30 days ago or earlier SHALL NOT be returned in the recently deleted list and SHALL NOT be restorable.

#### Scenario: AC-EDIT-05 hiding the longest record removes it from personal records

- **WHEN** the record holding the longest distance is hidden and then unhidden
- **THEN** while hidden the trends and personal records exclude it, and after unhiding they include it again

#### Scenario: AC-EFF-04 deleting the earlier record recomputes the later one

- **WHEN** two records exist on the same local day and the earlier one is deleted
- **THEN** the later record gets a new snapshot with reason recompute and the day's DailySummary excludes the deleted record

##### Example: every state change on the earlier record recomputes the later one

| Action on the earlier record | New recompute snapshot for the later record | Earlier record counted in DailySummary |
| --- | --- | --- |
| hide | yes | no |
| unhide | yes | yes |
| delete | yes | no |
| restore | yes | yes |

#### Scenario: AC-EDIT-06 a deleted record can be restored

- **WHEN** a record is deleted and then restored from recently deleted
- **THEN** after deletion it is absent from the activity list and the recently deleted list returns it with its remaining days, and after restoring it is back in the activity list

#### Scenario: AC-EDIT-07 a record deleted 30 days ago cannot be restored

- **WHEN** the recently deleted list is opened for a record deleted 30 days ago
- **THEN** the record is not returned and the restore endpoint returns error code not_found

### Requirement: Trend endpoints return period totals, weekly kcal and personal records

The trend read functions SHALL return, for a week or a month, total kcal, moving time, distance per activity type, activity count and active days, together with the previous period of the same length (FR-TRD-01, FR-TRD-02); kcal per week stacked by activity type (FR-TRD-03); and personal records including longest distance, longest duration, largest ascent, fastest 5 km run, and current and longest streak of weeks meeting the weekly goal (FR-TRD-04, FR-TRD-06). Hidden and deleted records SHALL be excluded. The create and import endpoints SHALL report which personal records the new record broke (FR-TRD-05).

#### Scenario: AC-TRD-01 weekly totals compare with last week

- **WHEN** 3 records exist this week and 2 last week and the weekly trend is requested
- **THEN** the response contains this week's totals and the change from last week

#### Scenario: AC-TRD-02 monthly totals compare with last month

- **WHEN** the trend is requested for the month period
- **THEN** every metric is computed for this month and compared with last month

#### Scenario: AC-TRD-03 one week's kcal by type

- **WHEN** records span several weeks and one week's bar is requested
- **THEN** the response contains that week's kcal per activity type and the total

#### Scenario: AC-TRD-04 a 12 km record breaks the 10 km longest distance

- **WHEN** the current longest distance is 10 km and a 12 km record is created
- **THEN** the create response marks the longest distance record as broken and the personal records return 12 km

#### Scenario: AC-TRD-05 hiding the 12 km record falls back to 10 km

- **WHEN** the longest record is 12 km, the second longest is 10 km, and the 12 km record is hidden
- **THEN** the personal records return 10 km as the longest distance

#### Scenario: AC-TRD-06 four completed weeks count as a streak of 4

- **WHEN** the weekly goal is 3, the previous 4 weeks each met it, and this week has 1 record so far
- **THEN** the current streak of weeks is 4

#### Scenario: AC-TRD-07 a missed week resets the current streak

- **WHEN** the weekly goal is 3, 4 consecutive weeks met it, and last week had only 2 records
- **THEN** the current streak is 0 and the longest streak stays 4

### Requirement: Account deletion endpoints verify the password and allow cancelling

The delete-account endpoint SHALL require the current password, SHALL set deletionRequestedAt and sign out every session of the user (FR-ACC-03). The cancel-deletion endpoint SHALL clear deletionRequestedAt for a signed-in user in the pending period so all records remain visible (FR-ACC-04).

#### Scenario: AC-ACC-04 confirming deletion with the password signs the user out

- **WHEN** a signed-in user enters the password and confirms account deletion
- **THEN** deletionRequestedAt is set, the response contains the deletion date 30 days later, and the user's sessions are signed out

##### Example: wrong password

- **GIVEN** a signed-in user whose password is "correct-pass"
- **WHEN** the delete-account endpoint is called with "wrong-pass"
- **THEN** it returns error code invalid_password and deletionRequestedAt stays null

#### Scenario: AC-ACC-05 cancelling deletion restores the account

- **WHEN** a user in the pending deletion period signs in and cancels deletion
- **THEN** deletionRequestedAt is cleared and all records remain readable

### Requirement: Activity list and detail endpoints return the signed-in user's records

The activity list endpoint SHALL return the signed-in user's not-deleted records from newest to oldest, 20 per page with a cursor for the next page (FR-HIST-01, FR-HIST-02), SHALL filter by activity type (FR-HIST-03), and SHALL exclude hidden records unless includeHidden is set, marking hidden records when included (FR-HIST-04). The detail endpoint SHALL return the record, its current snapshot's kcal breakdown, its segments with their status, and its edit history (FR-DTL-01..04), and SHALL return error code not_found for a record that does not exist, belongs to another user, or was deleted (NFR-COM-02). No response SHALL contain an effort field (FR-EFF-05).

#### Scenario: AC-HIST-01 25 records are returned as 20 and then 5

- **WHEN** a user with 25 records requests the activity list, then requests the next page with the returned cursor
- **THEN** the first page has the newest 20 records and a next cursor, and the second page has the remaining 5 and no next cursor

#### Scenario: AC-HIST-02 filtering by run returns only runs

- **WHEN** a user with run and walk records requests the list filtered by run
- **THEN** every returned record has type run

#### Scenario: AC-HIST-03 hidden records appear only when requested

- **WHEN** a user with one hidden record requests the list without and then with includeHidden
- **THEN** the first response excludes it, and the second includes it with hidden set to true

#### Scenario: AC-DTL-01 the kcal breakdown adds up to the record's kcal

- **WHEN** the detail of a computed record is requested
- **THEN** the values match the list item and the kcal breakdown subtotals sum to the record's kcal

#### Scenario: AC-DTL-02 an over-speed segment is returned with its status

- **WHEN** the detail of a record with an over-speed segment is requested
- **THEN** that segment is returned with status over_speed

#### Scenario: AC-DTL-03 the edit history shows the type change

- **WHEN** the detail of a record changed from walk to run is requested
- **THEN** editedAt is set and the edit history contains type before walk and after run with the edit time

#### Scenario: AC-DTL-04 another user's record returns 404

- **WHEN** account A requests the detail of a record owned by account B
- **THEN** the response is HTTP 404 with error code not_found

### Requirement: Profile endpoints read and update the signed-in user's profile

The profile endpoints SHALL return and update nickname, weight, birth year, timezone, unit system, default activity type and weekly goal (FR-PROF-01, FR-PROF-04..07), SHALL reject a weight outside 20–300 kg with error code invalid_request, and SHALL leave existing records' kcal unchanged when the weight changes (FR-PROF-03). The avatar endpoint SHALL accept only JPG or PNG files up to 5 MB and SHALL keep the previous avatar when rejecting (FR-PROF-02).

#### Scenario: AC-PROF-01 a new nickname is returned at once

- **WHEN** the nickname is changed to 小明
- **THEN** the update response and the next profile read both return 小明

#### Scenario: AC-PROF-02 a 6 MB image or a PDF is rejected

- **WHEN** a 6 MB image, and separately a PDF file, is uploaded as the avatar
- **THEN** the responses are file_too_large and invalid_file_type, and the avatar is unchanged

#### Scenario: AC-PROF-03 a weight change affects only later records

- **WHEN** the weight is changed from 60 kg to 65 kg after a run was recorded, and an identical run is then created
- **THEN** the new run's snapshot uses 65 kg and the earlier run's kcal is unchanged

#### Scenario: AC-PROF-04 a weight of 0 or 500 is rejected

- **WHEN** the profile is updated with a weight of 0, and separately 500
- **THEN** both return error code invalid_request and the weight is unchanged

### Requirement: Notification endpoints list, mark read and keep account security on

The notification list endpoint SHALL return the signed-in user's notifications newest first with an unread count (FR-NOTI-01). Marking one notification or all notifications as read SHALL update the unread count (FR-NOTI-02, FR-NOTI-03). The notification settings endpoint SHALL keep the account security type enabled for every channel even if the request turns it off (FR-NOTI-04).

#### Scenario: AC-NOTI-02 reading a notification marks it read

- **WHEN** an unread notification is marked as read
- **THEN** the list returns it with readAt set and the unread count decreases by 1

#### Scenario: AC-NOTI-03 marking all as read clears the count

- **WHEN** a user with 3 unread notifications marks all as read
- **THEN** the unread count is 0

#### Scenario: AC-NOTI-05 account security notifications cannot be turned off

- **WHEN** the notification settings are saved with the account security type turned off
- **THEN** the saved settings still have the account security type enabled

### Requirement: The badge list endpoint returns active badges with the user's earned time

The badge list endpoint SHALL return every active badge with its category, description and condition, the signed-in user's earned time for earned badges, and a progress value that is null until badge rules are implemented, and SHALL filter by name (FR-BADGE-01..03).

#### Scenario: earned and unearned badges are returned with their earned time

- **WHEN** a user who earned one of two active badges requests the badge list
- **THEN** the earned badge has earnedAt set, the other has earnedAt null, and draft or archived badges are not returned
