## ADDED Requirements

### Requirement: Tag endpoints let users find, create and delete their own tags

The tag endpoints SHALL list only the signed-in user's tags, filtered by a search text that the tag name contains (FR-REC-15). Creating a tag SHALL trim the name, SHALL accept 1–20 characters, and SHALL return the existing tag instead of creating a new one when the user already has a tag whose name is the same ignoring English letter case (FR-REC-15). Tags SHALL NOT be renamed. Deleting a tag SHALL remove it from every record that has it and SHALL keep those records (FR-EDIT-12).

#### Scenario: AC-REC-13 searching finds an existing tag and a new name creates a tag

- **WHEN** a user with the tag 晨跑 searches for 晨, and then creates the tag 間歇
- **THEN** the search returns 晨跑, and 間歇 is created as a new tag

#### Scenario: AC-REC-14 creating an existing name returns the existing tag

- **WHEN** a user with the tag 晨跑 creates a tag named 晨跑
- **THEN** the response is the existing tag 晨跑 and the user still has exactly one tag named 晨跑

##### Example: names that match an existing tag

| Existing tag | Name sent | Result |
| --- | --- | --- |
| 晨跑 | 晨跑 | existing 晨跑 returned |
| Run | " run " | existing Run returned |
| 晨跑 | 晨跑2 | new tag 晨跑2 created |

#### Scenario: AC-EDIT-10 deleting a tag removes it from every record

- **WHEN** the tag 晨跑 used by 3 records is deleted
- **THEN** none of the 3 records has the tag 晨跑 and all 3 records are still in the activity list

## MODIFIED Requirements

### Requirement: Activity write endpoints validate input and reject invalid records

The create-manual-activity and import-gpx endpoints SHALL reject a record whose duration is under 10 minutes (FR-REC-04). The import-gpx endpoint SHALL accept only GPX (XML) files up to 20 MB, SHALL reject files that are not GPX, are malformed, or contain external entity references, and SHALL create no record when rejecting (FR-REC-02, NFR-REC-03). Both endpoints SHALL accept an optional title, an optional mood (happy, neutral or sad) and an optional list of the user's tag ids (FR-REC-13, FR-REC-14, FR-REC-15). A title SHALL be 1–120 characters after trimming; when no title is sent the endpoint SHALL store the default title "{period}的{type}", where the period is 白天 from 07:00 to before 15:30, 黃昏 from 15:30 to before 19:00 and 夜晚 from 19:00 to before 07:00 of the start time in the record's timezone, and the type is 健走, 跑步 or 自行車. A tag id that is not the user's SHALL be rejected with error code invalid_request. Every rejection SHALL return an error with a stable error code.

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

#### Scenario: AC-REC-10 a run started at 18:00 gets the dusk title

- **WHEN** a user in Asia/Taipei creates a manual run starting at 18:00 without sending a title
- **THEN** the stored title is 黃昏的跑步

#### Scenario: AC-REC-11 the period boundaries include the lower bound

- **WHEN** a user in Asia/Taipei creates manual walks starting at 06:59, 07:00, 15:30 and 19:00 without sending titles
- **THEN** the stored titles are 夜晚的健走, 白天的健走, 黃昏的健走 and 夜晚的健走 in that order

##### Example: default title periods

| Start time (Asia/Taipei) | Stored title |
| --- | --- |
| 06:59 | 夜晚的健走 |
| 07:00 | 白天的健走 |
| 15:30 | 黃昏的健走 |
| 19:00 | 夜晚的健走 |

#### Scenario: AC-REC-12 a title over 120 characters or a blank title is rejected

- **WHEN** a manual record is created with a 121-character title, and separately with a title of only spaces
- **THEN** both return error code invalid_request and no activity row is created


### Requirement: Account deletion endpoints verify the password and allow cancelling

The delete-account endpoint SHALL require the current password, SHALL set deletionRequestedAt and sign out every session of the user (FR-ACC-02, NFR-ACC-01). The cancel-deletion endpoint SHALL clear deletionRequestedAt for a signed-in user in the pending period so all records remain visible (FR-ACC-03). The request and cancel times SHALL be kept as deletionRequestedAt and in the Supabase Auth audit log (NFR-ACC-04).

#### Scenario: AC-ACC-03 confirming deletion with the password signs the user out

- **WHEN** a signed-in user enters the password and confirms account deletion
- **THEN** deletionRequestedAt is set, the response contains the deletion date 30 days later, and the user's sessions are signed out

##### Example: wrong password

- **GIVEN** a signed-in user whose password is "correct-pass1"
- **WHEN** the delete-account endpoint is called with "wrong-pass1"
- **THEN** it returns error code invalid_password and deletionRequestedAt stays null

#### Scenario: AC-ACC-04 cancelling deletion restores the account

- **WHEN** a user in the pending deletion period signs in and cancels deletion
- **THEN** deletionRequestedAt is cleared and all records remain readable

### Requirement: Profile endpoints read and update the signed-in user's profile

The profile endpoints SHALL return and update nickname, gender, height, weight, timezone, unit system, default activity type and weekly goal (FR-PROF-01, FR-PROF-03..06), SHALL reject a weight outside 20–200 kg or a height outside 100–250 cm with error code invalid_request and leave the profile unchanged, and SHALL leave existing records' kcal unchanged when the weight changes (FR-PROF-02). The profile SHALL NOT contain an avatar or a birth year, and the avatar endpoints SHALL NOT exist. Every time the weekly goal is set, at character creation or by an update, the system SHALL record a weekly goal change whose effective week starts on the Monday of the current week in the user's timezone; several changes within one week SHALL leave only the last one for that week (FR-PROF-06, FR-TRD-06).

#### Scenario: AC-PROF-01 a new nickname is returned at once

- **WHEN** the nickname is changed to 小明
- **THEN** the update response and the next profile read both return 小明

#### Scenario: AC-PROF-02 a weight change affects only later records

- **WHEN** the weight is changed from 60 kg to 65 kg after a run was recorded, and an identical run is then created
- **THEN** the new run's snapshot uses 65 kg and the earlier run's kcal is unchanged

#### Scenario: AC-PROF-03 a weight of 0 or 500 or a height of 300 is rejected

- **WHEN** the profile is updated with a weight of 0, and separately 500, and separately with a height of 300
- **THEN** all return error code invalid_request and the weight and height are unchanged

#### Scenario: AC-PROF-05 changing the weekly goal records the change for this week

- **WHEN** a user whose weekly goal is 3 changes it to 4
- **THEN** a weekly goal change with count 4 and this week's Monday as its effective week is recorded, and the change recorded for earlier weeks still says 3

##### Example: two changes in one week

- **GIVEN** a user in Asia/Taipei whose weekly goal 3 was recorded effective from 2026-11-30
- **WHEN** on 2026-12-08 the goal is changed to 4 and then to 5
- **THEN** the weekly goal changes are (2026-11-30, 3) and (2026-12-07, 5)

### Requirement: Activity edits are validated, logged and recomputed

The update-activity endpoint SHALL allow changing the activity type, note, title, mood and tags for every record, and start time, duration, distance and ascent only for manual records (FR-EDIT-01, FR-EDIT-02, FR-EDIT-03, FR-EDIT-11). It SHALL reject an edit that leaves the record under 10 minutes (FR-EDIT-04), SHALL reject a blank title or a title over 120 characters and keep the stored title (FR-EDIT-11), SHALL write an ActivityEdit row with each changed field's before and after values (FR-EDIT-05, FR-EDIT-11), SHALL recompute the record and the later records of the same local day, update the DailySummary, and call the badge evaluation hook when the type, time, duration, distance or ascent changes (FR-EDIT-06, FR-EFF-04), SHALL NOT recompute when only the title, mood, tags or note change (FR-EDIT-11), SHALL NOT change the stored title when the type or start time changes (FR-EDIT-11), and SHALL reject a save based on an outdated version of the record (NFR-EDIT-02).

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

#### Scenario: AC-EDIT-09 changing the mood keeps kcal and is logged

- **WHEN** a record whose mood is neutral has its mood changed to happy and saved
- **THEN** the kcal is unchanged, no new snapshot is created, and an ActivityEdit row records mood before neutral and after happy

#### Scenario: AC-EDIT-11 changing the type keeps the title

- **WHEN** a manual record titled 白天的健走 has its type changed to run and saved
- **THEN** the title is still 白天的健走

#### Scenario: AC-EDIT-12 a blank title is rejected and the title is kept

- **WHEN** a run starting at 18:00 titled 晨間慢跑 is saved with an empty title
- **THEN** the endpoint returns error code invalid_request and the title is still 晨間慢跑

### Requirement: Activity list and detail endpoints return the signed-in user's records

The activity list endpoint SHALL return the signed-in user's not-deleted records from newest to oldest, 20 per page with a cursor for the next page (FR-HIST-01, FR-HIST-02), SHALL filter by activity type (FR-HIST-03), SHALL filter by one or more tag ids returning records that have any of them (FR-HIST-08), and SHALL exclude hidden records unless includeHidden is set, marking hidden records when included (FR-HIST-04). Each list item SHALL include the title and mood but not the tags; the detail SHALL include the title, mood and tags (FR-HIST-09). The detail endpoint SHALL return the record, its current snapshot's kcal breakdown, its segments with their status, and its edit history (FR-DTL-01..04), and SHALL return error code not_found for a record that does not exist, belongs to another user, or was deleted (NFR-COM-02). No response SHALL contain an effort field (FR-EFF-05).

#### Scenario: AC-HIST-01 25 records are returned as 20 and then 5

- **WHEN** a user with 25 records requests the activity list, then requests the next page with the returned cursor
- **THEN** the first page has the newest 20 records and a next cursor, and the second page has the remaining 5 and no next cursor

#### Scenario: AC-HIST-02 filtering by run returns only runs

- **WHEN** a user with run and walk records requests the list filtered by run
- **THEN** every returned record has type run

#### Scenario: AC-HIST-03 hidden records appear only when requested

- **WHEN** a user with one hidden record requests the list without and then with includeHidden
- **THEN** the first response excludes it, and the second includes it with hidden set to true

#### Scenario: AC-HIST-05 filtering by tags returns records with any selected tag

- **WHEN** a user has 5 records, 2 tagged 晨跑, 1 tagged 間歇 and 2 without tags, and requests the list filtered by 晨跑 and then by 晨跑 and 間歇
- **THEN** the first response has 2 records and the second has 3

#### Scenario: AC-HIST-06 the list shows title and mood and the detail adds tags

- **WHEN** a record titled 黃昏的跑步 with mood happy and the tag 晨跑 is requested in the list and in the detail
- **THEN** both return the title 黃昏的跑步 and mood happy, only the detail returns the tag 晨跑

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
