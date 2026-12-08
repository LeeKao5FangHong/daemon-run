## Purpose

Define the rules every frontend request goes through: versioned paths under /api/v1, cookie sessions with cross-site request protection, one error format, and an OpenAPI document with Swagger UI generated from the same route definitions. The frontend only knows these paths, so the backend behind them can change without changing the frontend.

## ADDED Requirements

### Requirement: Every frontend operation is served under a versioned /api/v1 path

Every operation the frontend performs SHALL be reachable under a path that starts with /api/v1, and the frontend SHALL NOT need a Supabase URL, table name or query syntax (NFR-COM-02). Within v1, changes SHALL stay backward compatible; an incompatible change SHALL be published under a new version path while the v1 route keeps working.

#### Scenario: an unknown v1 path returns not_found in the standard error format

- **WHEN** a request is sent to /api/v1/does-not-exist
- **THEN** the response is HTTP 404 with body {"error":{"code":"not_found"}}

### Requirement: Signed-in requests are authenticated from the session cookie and renewed transparently

A route that requires sign-in SHALL accept the session cookie or an Authorization Bearer token, SHALL return error code unauthorized when neither is valid, and SHALL renew an expired access token from the refresh cookie and return the renewed cookies in the same response, so the frontend never handles tokens (NFR-AUTH-04, FR-AUTH-07).

#### Scenario: a request without a session is rejected

- **WHEN** the activity list is requested with no cookie and no Authorization header
- **THEN** the response is HTTP 401 with error code unauthorized

#### Scenario: an expired access cookie is renewed from the refresh cookie

- **WHEN** the activity list is requested with an expired access cookie and a valid refresh cookie
- **THEN** the response is HTTP 200 with the list and sets new access and refresh cookies

### Requirement: Cookie-authenticated writes require the anti-forgery header

A POST, PUT, PATCH or DELETE request authenticated by cookie SHALL carry the header X-Requested-With: daemon-run; without it the request SHALL be rejected with error code csrf_rejected before any change is made. Requests authenticated with a Bearer token are not checked.

#### Scenario: a cookie write without the header changes nothing

- **WHEN** a signed-in user's cookies are sent to the hide endpoint without the X-Requested-With header
- **THEN** the response is HTTP 403 with error code csrf_rejected and the record is not hidden

### Requirement: The API documents itself with OpenAPI and Swagger UI

The API SHALL serve an OpenAPI 3.1 document at /api/v1/openapi.json and Swagger UI at /api-docs/index.html on the frontend site, both without sign-in. Swagger UI is a static frontend page because Supabase Edge Functions rewrite HTML responses to plain text. The document SHALL be generated from the same schemas the routes use to validate requests, and SHALL list every route with its request schema, its success response schema and its error codes.

#### Scenario: the document lists every route

- **WHEN** /api/v1/openapi.json is requested
- **THEN** it is a valid OpenAPI 3.1 document whose paths include every route in the design route table, and no response schema contains an effort field

#### Scenario: Swagger UI is reachable without signing in

- **WHEN** /api-docs/index.html is opened on the frontend site without a session
- **THEN** the Swagger UI page loads /api/v1/openapi.json and lists its routes
