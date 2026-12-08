# data-schema Specification

## Purpose

Define the access boundary of the backend data schema: every signed-in user reaches only their own records, and no effort value is readable with frontend credentials. Feature modules build on this boundary instead of re-implementing it per API.

## Requirements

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


<!-- @trace
source: 21-supabase-schema
updated: 2026-12-07
code:
  - src/components/icons/EyeIcon.tsx
  - supabase/functions/api/openapi.ts
  - src/components/icons/CaloriesIcon.tsx
  - src/assets/badges/badge-hours-10.svg
  - src/types/activity.ts
  - src/assets/badges/badge-first-run.svg
  - supabase/functions/api/services/activityReads.ts
  - .github/workflows/pr-check.yml
  - src/components/ActivityIcon.tsx
  - src/components/IconButton.tsx
  - src/types/api/notifications.ts
  - supabase/functions/api/index.ts
  - supabase/functions/api/services/account.ts
  - .env.test.example
  - src/components/FieldError.tsx
  - src/hooks/.gitkeep
  - src/assets/badges/badge-christmas.svg
  - src/assets/scenery/ground-grass-morning.svg
  - src/app/showcase/FormShowcase.tsx
  - supabase/functions/api/services/badges.ts
  - src/assets/badges/badge-active-days-7.svg
  - supabase/migrations/20261205010000_create_login_attempts.sql
  - docs/specs/00-overview.md
  - docs/specs/shared/nfr-common.md
  - src/assets/badges/badge-calories-300.svg
  - supabase/functions/api/routes/auth.ts
  - docs/specs/INDEX.md
  - supabase/functions/_shared/changeActivity.ts
  - src/app/showcase/ButtonShowcase.tsx
  - src/components/icons/Icon.tsx
  - src/types/api/common.ts
  - supabase/migrations/20261203120000_limit_deleted_activities.sql
  - supabase/migrations/20261204010000_raise_service_role_timeout.sql
  - docs/conventions/code-style.md
  - supabase/functions/api/routes/activities.ts
  - docs/conventions/react-patterns.md
  - src/components/Skeleton.tsx
  - supabase/functions/api/routes/notifications.ts
  - src/features/history/.gitkeep
  - src/app/PlaceholderPage.tsx
  - src/assets/scenery/ground-walk-night.svg
  - src/assets/mascot/mascot-home.svg
  - src/lib/apiError.ts
  - src/assets/scenery/grass-blades-afternoon.svg
  - src/assets/scenery/sky-night.svg
  - src/assets/scenery/ground-grass-afternoon.svg
  - src/components/Toast.tsx
  - src/assets/scenery/ground-walk-afternoon.svg
  - src/components/icons/DistanceIcon.tsx
  - src/components/icons/WalkIcon.tsx
  - docs/conventions/design-system.md
  - docs/specs/01-member/README.md
  - src/app/showcase/StateShowcase.tsx
  - src/app/showcase/ActivityShowcase.tsx
  - src/assets/scenery/flower-bush-afternoon.svg
  - supabase/functions/_shared/recompute.ts
  - docs/specs/shared/glossary.md
  - src/assets/badges/badge-collection-10.svg
  - supabase/functions/_shared/createActivity.ts
  - src/components/icons/BackIcon.tsx
  - src/assets/scenery/ground-run-afternoon.svg
  - public/favicon.svg
  - src/components/icons/TrashIcon.tsx
  - AGENTS.md
  - supabase/functions/api/app.ts
  - src/features/edit/.gitkeep
  - src/assets/scenery/sky-morning.svg
  - docs/HANDOFF.md
  - src/app/showcase/IconShowcase.tsx
  - src/app/router.tsx
  - src/assets/scenery/ground-ride-morning.svg
  - src/assets/scenery/ground-ride-night.svg
  - src/components/icons/BellIcon.tsx
  - src/components/icons/InfoIcon.tsx
  - src/types/api/activities.ts
  - supabase/migrations/20261203024805_create_notifications_and_badges.sql
  - public/apple-touch-icon.png
  - src/app/AppLayout.tsx
  - docs/conventions/README.md
  - supabase/functions/api/services/convert.ts
  - src/assets/badges/badge-first-walk.svg
  - public/api-docs/index.html
  - src/components/NotificationLink.tsx
  - src/assets/badges/badge-first-ride.svg
  - src/components/StatValue.tsx
  - src/components/icons/MenuIcon.tsx
  - src/assets/mascot/mascot-char.svg
  - src/components/icons/PaceIcon.tsx
  - supabase/migrations/20261203110000_create_trend_functions.sql
  - src/features/notify/.gitkeep
  - src/assets/scenery/grass-blades-morning.svg
  - src/components/icons/RunIcon.tsx
  - src/assets/badges/badge-new-year-2027.svg
  - supabase/functions/_shared/compute.ts
  - supabase/functions/_shared/personalRecords.ts
  - src/types/api/account.ts
  - supabase/migrations/20261203024715_create_snapshots_and_effort.sql
  - supabase/functions/_shared/activityStore.ts
  - supabase/seed.sql
  - src/components/icons/GiftIcon.tsx
  - tsconfig.node.json
  - supabase/functions/api/session.ts
  - src/components/icons/CheckIcon.tsx
  - src/types/api/auth.ts
  - src/features/user/.gitkeep
  - src/app/showcase/ComponentShowcasePage.tsx
  - docs/conventions/naming-and-structure.md
  - src/assets/scenery/ground-grass-night.svg
  - src/components/packStats.ts
  - src/app/showcase/ComponentShowcaseRoute.tsx
  - vitest.db.config.ts
  - supabase/functions/api/services/notifications.ts
  - .env.example
  - src/assets/scenery/grass-blades-night.svg
  - src/components/icons/CloseIcon.tsx
  - docs/specs/05-notification/notification.md
  - src/components/icons/CalendarIcon.tsx
  - docs/specs/01-member/profile.md
  - src/components/icons/FilterIcon.tsx
  - src/components/LoadingState.tsx
  - src/components/StatusIcon.tsx
  - supabase/functions/api/routes/trends.ts
  - .husky/commit-msg
  - docs/conventions/commit.md
  - src/components/icons/TimeIcon.tsx
  - package.json
  - docs/specs/01-member/auth.md
  - src/assets/scenery/ground-walk-morning.svg
  - src/components/icons/MoodSadIcon.tsx
  - src/lib/apiClient.ts
  - src/components/AppShell.tsx
  - src/assets/mascot/mascot-avatar.png
  - src/components/Card.tsx
  - src/components/SelectField.tsx
  - src/components/icons/SearchIcon.tsx
  - src/components/navLinkClass.ts
  - src/app/showcase/ShowcaseSection.tsx
  - src/app/showcase/CardShowcase.tsx
  - supabase/migrations/20261203024620_create_activities.sql
  - vite.config.ts
  - src/main.tsx
  - supabase/functions/_shared/errors.ts
  - src/app/providers.tsx
  - src/components/MenuDrawer.tsx
  - src/components/Switch.tsx
  - src/assets/badges/badge-collection-5.svg
  - src/locales/zh-TW.ts
  - supabase/functions/api/deps.ts
  - src/components/icons/MoodHappyIcon.tsx
  - src/app/App.tsx
  - src/components/TextField.tsx
  - supabase/migrations/20261203024849_add_rls_policies.sql
  - supabase/functions/api/services/auth.ts
  - src/components/StatGroup.tsx
  - .oxlintrc.json
  - docs/specs/01-member/account.md
  - src/types/api/trends.ts
  - src/styles/index.css
  - src/assets/scenery/mountain.svg
  - src/features/record/.gitkeep
  - src/assets/badges/badge-unknown.svg
  - index.html
  - src/components/icons/ChevronDownIcon.tsx
  - src/components/EmptyState.tsx
  - supabase/functions/_shared/time.ts
  - supabase/functions/api/deno.json
  - src/assets/badges/badge-steps-10000.svg
  - src/types/api/errors.ts
  - supabase/functions/_shared/gpx.ts
  - src/app/showcase/DialogShowcase.tsx
  - tsconfig.app.json
  - src/components/ActivityTag.tsx
  - tsconfig.json
  - src/components/icons/AlertIcon.tsx
  - src/features/badge/.gitkeep
  - supabase/functions/api/routes/account.ts
  - src/assets/scenery/ground-run-night.svg
  - src/assets/scenery/flower-bush-night.svg
  - src/assets/scenery/sky-afternoon.svg
  - src/components/Dialog.tsx
  - src/lib/.gitkeep
  - supabase/migrations/20261203100000_create_compute_functions.sql
  - src/components/Checkbox.tsx
  - supabase/migrations/20261203130000_create_cancel_account_deletion.sql
  - src/assets/scenery/grass-flowers.svg
  - .prettierignore
  - src/components/ErrorState.tsx
  - src/components/icons/MoodOkIcon.tsx
  - supabase/functions/api/services/activityWrites.ts
  - supabase/templates/recovery.html
  - src/assets/badges/badge-first-record.svg
  - src/assets/scenery/flower-bush-morning.svg
  - src/assets/scenery/ground-ride-afternoon.svg
  - supabase/migrations/20261205020000_create_avatars_bucket.sql
  - src/components/icons/EyeOffIcon.tsx
  - src/components/icons/RideIcon.tsx
  - supabase/config.toml
  - src/types/enums.ts
  - src/components/Button.tsx
  - supabase/README.md
  - src/assets/scenery/ground-run-morning.svg
  - src/components/icons/StopIcon.tsx
  - supabase/migrations/20261203024425_create_profiles.sql
tests:
  - supabase/tests/createManual.test.ts
  - supabase/tests/auth.test.ts
  - src/components/Dialog.test.tsx
  - supabase/tests/rls.test.ts
  - supabase/tests/accountDeletion.test.ts
  - supabase/tests/trends.test.ts
  - supabase/functions/_shared/time.test.ts
  - src/types/enums.test.ts
  - supabase/functions/api/app.test.ts
  - supabase/functions/_shared/gpx.test.ts
  - src/lib/apiClient.test.ts
  - supabase/tests/helpers/testUser.ts
  - supabase/tests/smoke/smoke.ts
  - src/app/showcase/ComponentShowcasePage.test.tsx
  - supabase/tests/helpers/fixtures.ts
  - src/components/AppShell.test.tsx
  - src/components/Field.test.tsx
  - supabase/functions/api/openapi.test.ts
  - src/components/States.test.tsx
  - supabase/tests/profileAndNotifications.test.ts
  - supabase/functions/_shared/recompute.test.ts
  - src/app/App.test.tsx
  - src/components/Toggle.test.tsx
  - src/components/packStats.test.ts
  - supabase/tests/readActivities.test.ts
  - supabase/tests/apiGateway.test.ts
  - src/lib/apiError.test.ts
  - supabase/functions/api/forwarding.test.ts
  - src/components/Button.test.tsx
  - supabase/tests/helpers/ip.ts
  - supabase/functions/_shared/compute.test.ts
  - supabase/tests/setState.test.ts
  - supabase/tests/testUser.test.ts
  - supabase/tests/computeFunctions.test.ts
  - supabase/tests/helpers/api.ts
  - supabase/tests/importGpx.test.ts
  - supabase/tests/updateActivity.test.ts
  - src/components/Activity.test.tsx
  - src/components/icons/Icon.test.tsx
  - src/components/Card.test.tsx
  - src/test/setup.ts
  - supabase/tests/helpers/endpoint.ts
-->

---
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

<!-- @trace
source: 21-supabase-schema
updated: 2026-12-07
code:
  - src/components/icons/EyeIcon.tsx
  - supabase/functions/api/openapi.ts
  - src/components/icons/CaloriesIcon.tsx
  - src/assets/badges/badge-hours-10.svg
  - src/types/activity.ts
  - src/assets/badges/badge-first-run.svg
  - supabase/functions/api/services/activityReads.ts
  - .github/workflows/pr-check.yml
  - src/components/ActivityIcon.tsx
  - src/components/IconButton.tsx
  - src/types/api/notifications.ts
  - supabase/functions/api/index.ts
  - supabase/functions/api/services/account.ts
  - .env.test.example
  - src/components/FieldError.tsx
  - src/hooks/.gitkeep
  - src/assets/badges/badge-christmas.svg
  - src/assets/scenery/ground-grass-morning.svg
  - src/app/showcase/FormShowcase.tsx
  - supabase/functions/api/services/badges.ts
  - src/assets/badges/badge-active-days-7.svg
  - supabase/migrations/20261205010000_create_login_attempts.sql
  - docs/specs/00-overview.md
  - docs/specs/shared/nfr-common.md
  - src/assets/badges/badge-calories-300.svg
  - supabase/functions/api/routes/auth.ts
  - docs/specs/INDEX.md
  - supabase/functions/_shared/changeActivity.ts
  - src/app/showcase/ButtonShowcase.tsx
  - src/components/icons/Icon.tsx
  - src/types/api/common.ts
  - supabase/migrations/20261203120000_limit_deleted_activities.sql
  - supabase/migrations/20261204010000_raise_service_role_timeout.sql
  - docs/conventions/code-style.md
  - supabase/functions/api/routes/activities.ts
  - docs/conventions/react-patterns.md
  - src/components/Skeleton.tsx
  - supabase/functions/api/routes/notifications.ts
  - src/features/history/.gitkeep
  - src/app/PlaceholderPage.tsx
  - src/assets/scenery/ground-walk-night.svg
  - src/assets/mascot/mascot-home.svg
  - src/lib/apiError.ts
  - src/assets/scenery/grass-blades-afternoon.svg
  - src/assets/scenery/sky-night.svg
  - src/assets/scenery/ground-grass-afternoon.svg
  - src/components/Toast.tsx
  - src/assets/scenery/ground-walk-afternoon.svg
  - src/components/icons/DistanceIcon.tsx
  - src/components/icons/WalkIcon.tsx
  - docs/conventions/design-system.md
  - docs/specs/01-member/README.md
  - src/app/showcase/StateShowcase.tsx
  - src/app/showcase/ActivityShowcase.tsx
  - src/assets/scenery/flower-bush-afternoon.svg
  - supabase/functions/_shared/recompute.ts
  - docs/specs/shared/glossary.md
  - src/assets/badges/badge-collection-10.svg
  - supabase/functions/_shared/createActivity.ts
  - src/components/icons/BackIcon.tsx
  - src/assets/scenery/ground-run-afternoon.svg
  - public/favicon.svg
  - src/components/icons/TrashIcon.tsx
  - AGENTS.md
  - supabase/functions/api/app.ts
  - src/features/edit/.gitkeep
  - src/assets/scenery/sky-morning.svg
  - docs/HANDOFF.md
  - src/app/showcase/IconShowcase.tsx
  - src/app/router.tsx
  - src/assets/scenery/ground-ride-morning.svg
  - src/assets/scenery/ground-ride-night.svg
  - src/components/icons/BellIcon.tsx
  - src/components/icons/InfoIcon.tsx
  - src/types/api/activities.ts
  - supabase/migrations/20261203024805_create_notifications_and_badges.sql
  - public/apple-touch-icon.png
  - src/app/AppLayout.tsx
  - docs/conventions/README.md
  - supabase/functions/api/services/convert.ts
  - src/assets/badges/badge-first-walk.svg
  - public/api-docs/index.html
  - src/components/NotificationLink.tsx
  - src/assets/badges/badge-first-ride.svg
  - src/components/StatValue.tsx
  - src/components/icons/MenuIcon.tsx
  - src/assets/mascot/mascot-char.svg
  - src/components/icons/PaceIcon.tsx
  - supabase/migrations/20261203110000_create_trend_functions.sql
  - src/features/notify/.gitkeep
  - src/assets/scenery/grass-blades-morning.svg
  - src/components/icons/RunIcon.tsx
  - src/assets/badges/badge-new-year-2027.svg
  - supabase/functions/_shared/compute.ts
  - supabase/functions/_shared/personalRecords.ts
  - src/types/api/account.ts
  - supabase/migrations/20261203024715_create_snapshots_and_effort.sql
  - supabase/functions/_shared/activityStore.ts
  - supabase/seed.sql
  - src/components/icons/GiftIcon.tsx
  - tsconfig.node.json
  - supabase/functions/api/session.ts
  - src/components/icons/CheckIcon.tsx
  - src/types/api/auth.ts
  - src/features/user/.gitkeep
  - src/app/showcase/ComponentShowcasePage.tsx
  - docs/conventions/naming-and-structure.md
  - src/assets/scenery/ground-grass-night.svg
  - src/components/packStats.ts
  - src/app/showcase/ComponentShowcaseRoute.tsx
  - vitest.db.config.ts
  - supabase/functions/api/services/notifications.ts
  - .env.example
  - src/assets/scenery/grass-blades-night.svg
  - src/components/icons/CloseIcon.tsx
  - docs/specs/05-notification/notification.md
  - src/components/icons/CalendarIcon.tsx
  - docs/specs/01-member/profile.md
  - src/components/icons/FilterIcon.tsx
  - src/components/LoadingState.tsx
  - src/components/StatusIcon.tsx
  - supabase/functions/api/routes/trends.ts
  - .husky/commit-msg
  - docs/conventions/commit.md
  - src/components/icons/TimeIcon.tsx
  - package.json
  - docs/specs/01-member/auth.md
  - src/assets/scenery/ground-walk-morning.svg
  - src/components/icons/MoodSadIcon.tsx
  - src/lib/apiClient.ts
  - src/components/AppShell.tsx
  - src/assets/mascot/mascot-avatar.png
  - src/components/Card.tsx
  - src/components/SelectField.tsx
  - src/components/icons/SearchIcon.tsx
  - src/components/navLinkClass.ts
  - src/app/showcase/ShowcaseSection.tsx
  - src/app/showcase/CardShowcase.tsx
  - supabase/migrations/20261203024620_create_activities.sql
  - vite.config.ts
  - src/main.tsx
  - supabase/functions/_shared/errors.ts
  - src/app/providers.tsx
  - src/components/MenuDrawer.tsx
  - src/components/Switch.tsx
  - src/assets/badges/badge-collection-5.svg
  - src/locales/zh-TW.ts
  - supabase/functions/api/deps.ts
  - src/components/icons/MoodHappyIcon.tsx
  - src/app/App.tsx
  - src/components/TextField.tsx
  - supabase/migrations/20261203024849_add_rls_policies.sql
  - supabase/functions/api/services/auth.ts
  - src/components/StatGroup.tsx
  - .oxlintrc.json
  - docs/specs/01-member/account.md
  - src/types/api/trends.ts
  - src/styles/index.css
  - src/assets/scenery/mountain.svg
  - src/features/record/.gitkeep
  - src/assets/badges/badge-unknown.svg
  - index.html
  - src/components/icons/ChevronDownIcon.tsx
  - src/components/EmptyState.tsx
  - supabase/functions/_shared/time.ts
  - supabase/functions/api/deno.json
  - src/assets/badges/badge-steps-10000.svg
  - src/types/api/errors.ts
  - supabase/functions/_shared/gpx.ts
  - src/app/showcase/DialogShowcase.tsx
  - tsconfig.app.json
  - src/components/ActivityTag.tsx
  - tsconfig.json
  - src/components/icons/AlertIcon.tsx
  - src/features/badge/.gitkeep
  - supabase/functions/api/routes/account.ts
  - src/assets/scenery/ground-run-night.svg
  - src/assets/scenery/flower-bush-night.svg
  - src/assets/scenery/sky-afternoon.svg
  - src/components/Dialog.tsx
  - src/lib/.gitkeep
  - supabase/migrations/20261203100000_create_compute_functions.sql
  - src/components/Checkbox.tsx
  - supabase/migrations/20261203130000_create_cancel_account_deletion.sql
  - src/assets/scenery/grass-flowers.svg
  - .prettierignore
  - src/components/ErrorState.tsx
  - src/components/icons/MoodOkIcon.tsx
  - supabase/functions/api/services/activityWrites.ts
  - supabase/templates/recovery.html
  - src/assets/badges/badge-first-record.svg
  - src/assets/scenery/flower-bush-morning.svg
  - src/assets/scenery/ground-ride-afternoon.svg
  - supabase/migrations/20261205020000_create_avatars_bucket.sql
  - src/components/icons/EyeOffIcon.tsx
  - src/components/icons/RideIcon.tsx
  - supabase/config.toml
  - src/types/enums.ts
  - src/components/Button.tsx
  - supabase/README.md
  - src/assets/scenery/ground-run-morning.svg
  - src/components/icons/StopIcon.tsx
  - supabase/migrations/20261203024425_create_profiles.sql
tests:
  - supabase/tests/createManual.test.ts
  - supabase/tests/auth.test.ts
  - src/components/Dialog.test.tsx
  - supabase/tests/rls.test.ts
  - supabase/tests/accountDeletion.test.ts
  - supabase/tests/trends.test.ts
  - supabase/functions/_shared/time.test.ts
  - src/types/enums.test.ts
  - supabase/functions/api/app.test.ts
  - supabase/functions/_shared/gpx.test.ts
  - src/lib/apiClient.test.ts
  - supabase/tests/helpers/testUser.ts
  - supabase/tests/smoke/smoke.ts
  - src/app/showcase/ComponentShowcasePage.test.tsx
  - supabase/tests/helpers/fixtures.ts
  - src/components/AppShell.test.tsx
  - src/components/Field.test.tsx
  - supabase/functions/api/openapi.test.ts
  - src/components/States.test.tsx
  - supabase/tests/profileAndNotifications.test.ts
  - supabase/functions/_shared/recompute.test.ts
  - src/app/App.test.tsx
  - src/components/Toggle.test.tsx
  - src/components/packStats.test.ts
  - supabase/tests/readActivities.test.ts
  - supabase/tests/apiGateway.test.ts
  - src/lib/apiError.test.ts
  - supabase/functions/api/forwarding.test.ts
  - src/components/Button.test.tsx
  - supabase/tests/helpers/ip.ts
  - supabase/functions/_shared/compute.test.ts
  - supabase/tests/setState.test.ts
  - supabase/tests/testUser.test.ts
  - supabase/tests/computeFunctions.test.ts
  - supabase/tests/helpers/api.ts
  - supabase/tests/importGpx.test.ts
  - supabase/tests/updateActivity.test.ts
  - src/components/Activity.test.tsx
  - src/components/icons/Icon.test.tsx
  - src/components/Card.test.tsx
  - src/test/setup.ts
  - supabase/tests/helpers/endpoint.ts
-->