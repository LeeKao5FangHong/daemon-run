## ADDED Requirements

### Requirement: Activity list endpoints search, filter and sort with stable cursor pages

The activity list endpoint and the recently deleted endpoint SHALL accept the same conditions and SHALL return only records that match all of them (FR-HIST-16, FR-EDIT-13): a keyword matched case-insensitively and partially against the title and tag names, or only against tag names when it starts with `#`, ignoring surrounding whitespace and treating an empty keyword as no search (FR-HIST-08, FR-HIST-12); one or more activity types returning records of any selected type, where selecting all three types returns the same records as no type filter (FR-HIST-03); one or more moods returning records with any selected mood and excluding records without a mood (FR-HIST-13); a distance lower and upper bound in metres, both inclusive, excluding records without a distance when either bound is set (FR-HIST-14); a from and to date compared with the record's local start date, both inclusive (FR-HIST-06); and includeHidden (FR-HIST-04). The endpoints SHALL sort by start time newest first by default, or by start time oldest first, distance or kcal in either direction; records without the sort value SHALL come last, and equal values SHALL be ordered by start time newest first (FR-HIST-15). Pages SHALL hold 20 records by default and the next cursor SHALL continue the requested order without duplicates or omissions across pages (FR-HIST-02, FR-HIST-15). A cursor created for a different sort SHALL be rejected with error code invalid_request.

#### Scenario: AC-HIST-09 adding types widens the result and all three types equal no filter

- **WHEN** a user with one run, one walk and one ride requests the list filtered by run, then by run and walk, then by run, walk and ride
- **THEN** the responses have 1, 2 and 3 records, and the last response equals the unfiltered list

#### Scenario: AC-HIST-10 the date range includes both days by local start date

- **WHEN** a user with records starting at 12/1 23:30, 12/2 00:10, 12/3 23:50 and 12/4 00:00 Taiwan time requests the list from 12/2 to 12/3
- **THEN** only the records starting at 12/2 00:10 and 12/3 23:50 are returned

#### Scenario: AC-HIST-11 a keyword matches titles and tags, and a leading # matches only tags

- **WHEN** a user has records titled 晨間慢跑 without tags, 黃昏的跑步 tagged 晨跑 and 白天的健走 without tags, and searches 晨 and then #晨
- **THEN** searching 晨 returns the first two records and searching #晨 returns only the record tagged 晨跑

#### Scenario: AC-HIST-12 moods are combined with any-match and records without a mood are excluded

- **WHEN** a user with one happy, one sad and one record without a mood filters by happy and then by happy and sad
- **THEN** the first response has 1 record, the second has 2, and the record without a mood appears in neither

#### Scenario: AC-HIST-13 a distance range is inclusive and excludes records without a distance

- **WHEN** a user with records of 3 km, 5 km, 8 km and a manual record without a distance requests 3–5 km and then requests without distance bounds
- **THEN** the first response has the 3 km and 5 km records and the second has all 4 records

#### Scenario: AC-HIST-15 sorting by distance ascending pages without duplicates and puts missing distances last

- **WHEN** a user with 25 records, one without a distance, requests the list sorted by distance ascending and follows the next cursor
- **THEN** the two pages hold 20 and 5 records ordered by distance from shortest to longest, no record appears twice or is missing, and the record without a distance is last

#### Scenario: AC-HIST-16 combined filters and sort return only matching records in order

- **WHEN** a user with run and walk records with happy and sad moods requests type run, mood happy, sorted by kcal descending
- **THEN** only happy runs are returned, ordered by kcal from highest to lowest

### Requirement: The max distance endpoint returns the user's longest record distance

The max distance endpoint SHALL return the largest distance in metres among the signed-in user's not-deleted records, including hidden records, and SHALL return 0 when the user has no record with a distance (FR-HIST-14).

#### Scenario: AC-HIST-14 the longest distance includes hidden records and excludes deleted ones

- **WHEN** a user whose longest not-deleted record is a hidden 12.34 km record, and who also has a deleted 20 km record, requests the max distance
- **THEN** the response is 12340 metres, and a user without records gets 0

### Requirement: The recently deleted endpoint supports the list conditions and remaining days

The recently deleted endpoint SHALL return only the signed-in user's records deleted less than 30 days ago, each with its remaining days, using the same conditions, sorting and cursor pages as the activity list, and SHALL NOT return records that are not deleted (FR-EDIT-08, FR-EDIT-13).

#### Scenario: AC-EDIT-17 filtering recently deleted by run returns only deleted runs

- **WHEN** a user with a deleted 5 km run, a deleted walk and a not-deleted run requests recently deleted filtered by run, sorted by distance descending
- **THEN** only the deleted run is returned with its remaining days, and the not-deleted run is not returned

### Requirement: Batch delete and batch restore change all records in one transaction without versions

The batch delete endpoint SHALL move every requested record to recently deleted and the batch restore endpoint SHALL restore every requested record, without checking record versions, in one database transaction in which a failure leaves every record unchanged (FR-EDIT-08, FR-EDIT-10, NFR-EDIT-02). Each changed record SHALL get its own edit history entry, and later records of the affected days and the daily summaries SHALL be recomputed (FR-EDIT-05, FR-EFF-04). Batch delete SHALL return error code not_found and change nothing when any id does not exist or belongs to another user, and SHALL skip records already deleted without error (NFR-COM-02). Batch restore SHALL return error code not_found and change nothing when any id does not exist, belongs to another user, or was deleted 30 days ago or more.

#### Scenario: AC-EDIT-13 batch delete moves the selected records to recently deleted

- **WHEN** a user with 3 records batch deletes 2 of them
- **THEN** the list returns only the third record, recently deleted returns the 2 records with remaining days, and each of the 2 records has one edit entry for the deletion

#### Scenario: AC-EDIT-14 batch restore fails as a whole when one record expired

- **WHEN** a user batch restores records A and B where B was deleted 30 days ago or more
- **THEN** the response is not_found and neither A nor B is restored

#### Scenario: AC-EDIT-15 batch delete ignores record versions

- **WHEN** a user batch deletes two records, one of which was edited after the list was loaded so its version changed
- **THEN** both records are deleted and no conflict is returned

#### Scenario: AC-EDIT-16 a failure on the second record leaves both records and the daily kcal unchanged

- **WHEN** two records on the same day are deleted in one batch transaction and the write for the second record fails
- **THEN** both records remain in the list and the day's kcal total is unchanged

#### Scenario: AC-EDIT-18 batch delete rejects another user's record and skips already deleted records

- **WHEN** user A with record X and deleted record Y batch deletes X and user B's record Z, then batch deletes X and Y
- **THEN** the first response is not_found and X and Z are unchanged; the second succeeds, X moves to recently deleted and Y is unchanged
