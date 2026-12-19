## Purpose

The frontend reads and writes the user's activities and tags through the versioned `/api/v1` endpoints instead of in-memory sample data. This capability defines what the activity API client returns to screens, how API fields map to frontend types, and how failures reach the user.

## ADDED Requirements

### Requirement: Creating an activity returns the calculated result

The activity API client SHALL return `{ activityId, kcal, brokenRecords, badges }` when an activity is created, taking the values from the backend response, so the result screen can show calories, broken personal records and badges without another request (FR-REC-01, FR-REC-06, FR-TRD-05). The sample implementation SHALL return the same shape. Tag names SHALL be resolved to tag ids through `POST /api/v1/tags` before the activity is created, so an existing tag with the same name is reused (FR-REC-15).

#### Scenario: AC-REC-01 saving a manual run returns its calories for the result screen

- **WHEN** a signed-in user weighing 60 kg saves a manual run of 30 minutes and 5 km
- **THEN** the client sends `POST /api/v1/activities/manual` with `type` run, `elapsedSec` 1800 and `distanceM` 5000, and returns the response's `activityId`, `kcal`, `brokenRecords` and `badges` so the result screen is shown

##### Example: response mapped to the creation result

- **GIVEN** the API responds `{ activityId: "a1", version: 1, kcal: 294, brokenRecords: ["longestDistance"], badges: [] }`
- **WHEN** `createActivity` resolves
- **THEN** it resolves to `{ activityId: "a1", kcal: 294, brokenRecords: ["longestDistance"], badges: [] }`

#### Scenario: AC-REC-02 a record shorter than 10 minutes is not saved

- **WHEN** the API rejects a creation with error code `duration_too_short`
- **THEN** the client rejects with an `ApiError` whose code is `duration_too_short`, so the form shows "未滿 10 分鐘，無法儲存"

#### Scenario: AC-REC-14 entering an existing tag name reuses the tag

- **WHEN** tag "晨跑" exists and the user creates an activity with tag name "晨跑"
- **THEN** the client sends `POST /api/v1/tags` with name "晨跑", uses the returned existing tag id in `tagIds`, and the tag list has no duplicate "晨跑"

### Requirement: Activity detail is read from the API and mapped to frontend fields

The client SHALL read a detail with `GET /api/v1/activities/{id}`, validate it with the shared Zod schema, and map it to the frontend `ActivityDetail`: `hidden` to `isHidden`, `tags[].name` to `tagNames`, `snapshot.weightKgUsed` to `weightKg`, `segments[].startT`/`endT` to `startAt`/`endAt`, the snapshot's speed-band breakdown to `kcalBreakdown`, and `route` to null (FR-DTL-01, FR-DTL-02, FR-DTL-03, FR-DTL-04, FR-HIST-09). A detail whose `snapshot` is null SHALL be treated as an error (NFR-COM-08). The client SHALL NOT compute calories (NFR-KCAL-01) and SHALL NOT request effort values (FR-EFF-05).

#### Scenario: AC-DTL-01 detail data matches the list

- **WHEN** a calculated activity is opened from the list
- **THEN** the detail's `kcal`, `distanceM`, `startedAt` and `movingSec` are the API values unchanged, identical to the list item, and each `kcalBreakdown` row carries the speed range, duration, MET and kcal from the snapshot's speed-band breakdown, with the row subtotals summing to `kcal`

#### Scenario: AC-DTL-03 an edited activity carries its edit history

- **WHEN** an activity changed from walk to run is opened
- **THEN** `edits` contains the API's edit entries newest first, including the type's before and after values

#### Scenario: AC-HIST-06 tags are shown only in the detail

- **WHEN** an activity titled "黃昏的跑步" with mood happy and tag "晨跑" is read
- **THEN** the list item has `title` and `mood` but no tags, and the detail has `title`, `mood` and `tagNames` ["晨跑"]

#### Scenario: AC-DTL-04 another account's activity is not found

- **WHEN** account A requests an activity that belongs to account B and the API responds 404 `not_found`
- **THEN** the client rejects with an `ApiError` whose status is 404 and code is `not_found`, so the page shows "找不到這筆紀錄"

### Requirement: Activity list is read from the API with filters and cursor paging

The client SHALL read the list with `GET /api/v1/activities`, passing the type, "show hidden" and tag filters and the cursor, and return at most 20 items per page with `nextCursor` (FR-HIST-01, FR-HIST-02, FR-HIST-03, FR-HIST-04, FR-HIST-08). Parameters for keyword, multiple types, moods, distance range, date range, sort and the paged "recently deleted" list SHALL use the endpoints and schemas added by issue #79.

#### Scenario: AC-HIST-01 the list loads 20 items and then the rest

- **WHEN** the user has 25 activities and scrolls the list to the end
- **THEN** the first request returns 20 items with a `nextCursor`, and the request with that cursor returns the remaining 5 with `nextCursor` null

#### Scenario: AC-HIST-02 filtering by run

- **WHEN** the user filters by "跑步"
- **THEN** the client sends the run type filter and shows only the run activities the API returns

#### Scenario: AC-HIST-03 hidden activities appear only when the switch is on

- **WHEN** the list is opened and then "顯示已隱藏" is turned on
- **THEN** the first request does not include hidden activities, the second sends `includeHidden=true`, and the hidden item has `isHidden` true

#### Scenario: AC-HIST-05 filtering by tags returns activities with any selected tag

- **WHEN** the user selects "晨跑" and then also "間歇"
- **THEN** the client sends `tagIds` with one id and then with both ids joined by commas

### Requirement: Edits, hiding, deleting and restoring go through the API

The client SHALL send edits with `PATCH /api/v1/activities/{id}` carrying the read `version`, resolving tag names to ids first, and SHALL omit start time, duration, distance and ascent when the activity's source is not `manual` (FR-EDIT-01, FR-EDIT-02, FR-EDIT-11). Hiding and unhiding SHALL use `POST /api/v1/activities/{id}/hide` and `/unhide` with the version (FR-EDIT-07). Deleting and restoring SHALL use the batch endpoints added by issue #79 (FR-EDIT-08). Deleting a tag SHALL use `DELETE /api/v1/tags/{id}` (FR-EDIT-12).

#### Scenario: AC-EDIT-01 changing a GPS walk to a run

- **WHEN** the user changes a GPS walk's type to run and saves
- **THEN** the client sends `PATCH` with `version` and `changes.type` run, and the following detail read shows the recalculated `kcal` and the edit entry

#### Scenario: AC-EDIT-02 GPS and imported records do not send track fields

- **WHEN** an activity whose source is `web_gps` or `gpx` is saved from the edit screen
- **THEN** the request's `changes` contains none of `startedAt`, `elapsedSec`, `distanceM` and `ascentM`

#### Scenario: AC-EDIT-08 a stale version shows the reload prompt

- **WHEN** two tabs edit the same activity and the second save is answered with 409 `conflict`
- **THEN** the client rejects with an `ApiError` whose code is `conflict`, the screen shows "紀錄已被更新，請重新載入", and the first change is not overwritten

#### Scenario: AC-EDIT-06 deleting and restoring an activity

- **WHEN** the user deletes an activity and then restores it from "最近刪除"
- **THEN** the client calls the batch delete endpoint, the "recently deleted" list returns the item with `remainingDays`, and the batch restore endpoint returns it to the list

#### Scenario: AC-EDIT-07 an activity deleted 30 days ago cannot be restored

- **WHEN** the API answers a restore with 404 `not_found` because an activity was deleted 30 days ago
- **THEN** the client rejects with an `ApiError` whose code is `not_found` and no activity is restored

#### Scenario: AC-EDIT-10 deleting a tag keeps the activities

- **WHEN** tag "晨跑" is used by 3 activities and the user deletes it
- **THEN** the client sends `DELETE /api/v1/tags/{id}` and the 3 activities remain in the list without that tag

### Requirement: Network and invalid responses surface as ApiError

The client SHALL reject with an `ApiError` of code `network` when the request cannot reach the API and with code `unknown` when a response does not match the shared schema, so screens show a plain-language message with a retry and never show error codes (NFR-COM-08).

#### Scenario: NFR-COM-08 a network failure offers a retry

- **WHEN** the network request fails before a response is received
- **THEN** the client rejects with an `ApiError` whose status is 0 and code is `network`

#### Scenario: NFR-COM-08 a detail without a snapshot is an error

- **WHEN** `GET /api/v1/activities/{id}` responds 200 with `snapshot` null
- **THEN** the client rejects with an `ApiError` whose code is `unknown`, so the detail page shows a plain-language error with a retry

#### Scenario: NFR-COM-08 a malformed response is not passed to screens

- **WHEN** the API responds 200 with a body missing `kcal`
- **THEN** the client rejects with an `ApiError` whose code is `unknown`
