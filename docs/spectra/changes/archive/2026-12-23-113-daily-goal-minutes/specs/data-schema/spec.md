## ADDED Requirements

### Requirement: Profiles store an optional daily goal in minutes

The profiles table SHALL have a nullable daily goal column whose default is null, and a database check SHALL accept only null or whole minutes from 5 to 180 that are multiples of 5 (FR-PROF-06). The signed-in user SHALL be able to update this column on their own profile row with frontend credentials, and SHALL NOT be able to update it on another user's row (NFR-COM-02).

#### Scenario: AC-PROF-06 a new profile starts without a daily goal

- **WHEN** a profile row is inserted without a daily goal
- **THEN** its daily goal is null

#### Scenario: AC-PROF-06 the database rejects a daily goal outside 5–180 or not a multiple of 5

- **WHEN** a profile's daily goal is written directly as 0, 32 or 185
- **THEN** the database rejects the write with a check violation and the stored goal is unchanged

##### Example: database check

| Value written | Result |
| --- | --- |
| null | accepted |
| 5 | accepted |
| 180 | accepted |
| 0 | check violation |
| 32 | check violation |
| 185 | check violation |
