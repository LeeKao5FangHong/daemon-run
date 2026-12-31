## Purpose

Defines where test-only buttons, pages and API routes are available. They exist to help the team exercise flows quickly, and they stay out of reach in any environment that has not explicitly enabled them.

## ADDED Requirements

### Requirement: Frontend test tools are off unless explicitly enabled

The frontend SHALL enable test tools when it runs on the development server, or when it was built with the environment variable `VITE_ENABLE_TEST_TOOLS` set to exactly `true`. Every other build SHALL have test tools disabled (NFR-COM-14).

#### Scenario: NFR-COM-14 only the exact value true enables test tools in a build

- **WHEN** the frontend is built with a given value of `VITE_ENABLE_TEST_TOOLS`
- **THEN** test tools are enabled only when the value is exactly `true`

##### Example: flag values outside the development server

| Value | Test tools |
| ----- | ---------- |
| not set | disabled |
| empty string | disabled |
| `false` | disabled |
| `TRUE` | disabled |
| `1` | disabled |
| `true` | enabled |

#### Scenario: NFR-COM-14 the development server always enables test tools

- **WHEN** the frontend runs on the development server and `VITE_ENABLE_TEST_TOOLS` is not set
- **THEN** test tools are enabled

### Requirement: Disabled test tools are neither visible nor reachable by URL

While test tools are disabled, the frontend SHALL NOT render any test button and SHALL treat test-only page addresses as addresses that do not exist (NFR-COM-14).

#### Scenario: NFR-COM-14 the home page has no test button

- **WHEN** test tools are disabled and a signed-in user opens the home page on a phone or on a desktop
- **THEN** the home page has no "測試" button, and all other shortcuts are still shown

#### Scenario: NFR-COM-14 the live recording page has no test buttons

- **WHEN** test tools are disabled and a user opens the live recording page and starts a workout
- **THEN** neither the "測試時段" button nor the "測試：＋10 分鐘" button is shown

#### Scenario: NFR-COM-14 the component showcase address shows the not-found page

- **WHEN** test tools are disabled and a user opens `/components`
- **THEN** the not-found page is shown

### Requirement: Test API routes exist only where explicitly enabled

The API SHALL register the `/api/v1/test/*` routes only when the Edge Function secret `ENABLE_TEST_ENDPOINTS` is exactly `true`. Otherwise requests to those routes SHALL receive the same response as a path that does not exist (NFR-COM-14).

#### Scenario: NFR-COM-14 test routes are absent by default

- **WHEN** `ENABLE_TEST_ENDPOINTS` is not set and a signed-in user calls a `/api/v1/test/*` route
- **THEN** the API responds with HTTP 404
