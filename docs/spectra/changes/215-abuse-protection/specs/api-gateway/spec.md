## ADDED Requirements

### Requirement: Signed-in requests are limited per user per minute

Every request that passes signed-in authentication SHALL be counted per user account, not per IP address (NFR-COM-13). Requests SHALL be counted in three groups with these per-minute limits, which are provisional: GPX import and GPS upload (paths /activities/import-gpx and /activities/gps) 10 requests; other GET and HEAD requests 120 requests; all other requests 30 requests. Each user and each group SHALL be counted separately, in a fixed one-minute window that starts with the first request of the window. A request over the limit SHALL return HTTP 429 with error code rate_limited and a Retry-After header holding the whole seconds, from 1 to 60, until the window ends; requests within the limit SHALL behave as before. If the count cannot be recorded because of a database error, the request SHALL proceed.

#### Scenario: NFR-COM-13 a request over the per-minute limit is rejected with Retry-After

- **WHEN** a signed-in user sends more requests in one group within one minute than that group's limit
- **THEN** each request over the limit returns HTTP 429 with error code rate_limited and a Retry-After header between 1 and 60

##### Example: group limits

| Request | Group | Requests within one minute | Result of the last request |
| --- | --- | --- | --- |
| GET /activities | read | 120 | normal response |
| GET /activities | read | 121 | 429 rate_limited |
| PATCH /me/profile | write | 31 | 429 rate_limited |
| POST /activities/import-gpx | heavy | 11 | 429 rate_limited |

#### Scenario: NFR-COM-13 other users and other groups are not affected

- **WHEN** one signed-in user has reached the read limit
- **THEN** that user's write requests and another user's read requests still receive normal responses
