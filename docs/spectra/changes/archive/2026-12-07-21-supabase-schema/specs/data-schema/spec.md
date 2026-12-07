## Purpose

Define the access boundary of the backend data schema: every signed-in user reaches only their own records, and no effort value is readable with frontend credentials. Feature modules build on this boundary instead of re-implementing it per API.

## ADDED Requirements

### Requirement: Users can only access their own data

Every table that stores per-user data SHALL enable row level security so that a request made with frontend credentials (the anon or authenticated role) only returns and only changes rows owned by the signed-in user (NFR-COM-02, NFR-COM-03). A request for another user's row SHALL return no row, so the API layer can answer 404 without revealing whether the row exists.

#### Scenario: AC-DTL-04 account A cannot read account B's activity

- **WHEN** a request signed in as account A selects an activity row owned by account B by its id
- **THEN** the query returns zero rows and no error that reveals the row exists

##### Example: per-user tables checked with account A's session

| Table owned by account B | Rows returned to account A |
| --- | --- |
| profiles | 0 |
| activities | 0 |
| activity_tracks | 0 |
| effort_snapshots | 0 |
| segments | 0 |
| activity_edits | 0 |
| daily_summaries | 0 |
| notifications | 0 |
| notification_prefs | 0 |
| user_badges | 0 |

### Requirement: Effort values are not readable with frontend credentials

Effort values SHALL be stored only where the anon and authenticated roles have no read access, so that no API built on frontend credentials can return them (FR-EFF-05). This covers Activity.effort, the effort fields of EffortSnapshot (effortFromSegments, ascentBonus, effortRaw, dailyEffortBefore, effortFinal), Segment.coef and Segment.effort, and DailySummary.effortRaw and effortCounted.

#### Scenario: AC-EFF-05 responses for records, lists and trends contain no effort field

- **WHEN** an existing record is present and a request signed in as its owner reads the activities, effort_snapshots, segments and daily_summaries tables with frontend credentials
- **THEN** no returned row contains any effort-related field, and a direct query for an effort column or an effort table fails with an error

##### Example: owner reads with frontend credentials

| Query by the owner | Expected result |
| --- | --- |
| select all permitted columns of activities | no column named effort |
| select all permitted columns of effort_snapshots | none of effort_from_segments, ascent_bonus, effort_raw, daily_effort_before, effort_final |
| select all permitted columns of segments | neither coef nor effort |
| select all permitted columns of daily_summaries | neither effort_raw nor effort_counted |
| select effort from activities | error: column does not exist or permission denied |
| select from an effort table outside the public schema | error: permission denied |
