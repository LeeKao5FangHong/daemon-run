## ADDED Requirements

### Requirement: List and batch database functions keep access limited to the owner

The list_activities function SHALL run with the caller's privileges and return only the caller's records (NFR-COM-02). The save_activity_batch function SHALL be executable only by the service role and SHALL apply all of its payloads in one transaction, rolling back every payload when any of them fails (FR-EDIT-10).

#### Scenario: list_activities returns only the caller's records

- **WHEN** user A calls list_activities with A's credentials while user B also has records
- **THEN** only A's records are returned

#### Scenario: save_activity_batch is not executable with frontend credentials and rolls back on failure

- **WHEN** an authenticated user calls save_activity_batch, and the service role calls it with a payload list whose second payload refers to a missing record
- **THEN** the authenticated call is rejected, and the service role call fails without applying the first payload
