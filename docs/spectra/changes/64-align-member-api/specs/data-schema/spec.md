## MODIFIED Requirements

### Requirement: Users can only access their own data

Every table that stores per-user data SHALL enable row level security so that a request made with frontend credentials (the anon or authenticated role) only returns and only changes rows owned by the signed-in user (NFR-COM-02, NFR-COM-03). A request for another user's row SHALL return no row, so the API layer can answer 404 without revealing whether the row exists. Tags, the links between records and tags, and weekly goal changes SHALL follow the same rule; the password reset code table SHALL NOT be readable with frontend credentials at all.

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
| tags | 0 |
| activity_tags | 0 |
| weekly_goal_changes | 0 |
