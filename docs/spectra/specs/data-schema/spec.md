# data-schema Specification

## Purpose

Define the access boundary of the backend data schema: every signed-in user reaches only their own records, and no effort value is readable with frontend credentials. Feature modules build on this boundary instead of re-implementing it per API.

## Requirements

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


<!-- @trace
source: 64-align-member-api
updated: 2026-12-09
code:
  - src/features/history/components/KcalBreakdownTable.tsx
  - src/features/history/index.ts
  - src/features/record/components/DateTimeSheet.tsx
  - supabase/functions/api/routes/trends.ts
  - src/components/SelectField.tsx
  - src/components/ToastHost.tsx
  - supabase/migrations/20261208040000_add_activity_title_mood_tags.sql
  - supabase/templates/confirmation.html
  - src/features/history/hooks/useDeleteActivities.ts
  - supabase/migrations/20261208020000_create_weekly_goal_changes.sql
  - src/features/history/components/ActivityListItem.tsx
  - supabase/README.md
  - src/components/PageTitleRow.tsx
  - src/components/Toast.tsx
  - supabase/functions/api/routes/auth.ts
  - src/features/history/components/HistoryHeader.tsx
  - src/features/history/components/InlineError.tsx
  - src/types/api/account.ts
  - src/features/history/components/ActivityCard.tsx
  - src/features/user/schemas.ts
  - supabase/functions/api/services/auth.ts
  - src/components/BottomSheet.tsx
  - src/features/history/hooks/useSelection.ts
  - src/features/record/index.ts
  - src/features/history/api.ts
  - src/features/history/components/RouteMap.tsx
  - .github/ISSUE_TEMPLATE/3-design.yml
  - src/features/history/hooks/useScrollbarWidth.ts
  - src/features/history/hooks/useActivities.ts
  - supabase/functions/api/deps.ts
  - supabase/functions/api/routes/account.ts
  - src/components/icons/ArrowDownIcon.tsx
  - src/features/user/components/TimezoneSelect.tsx
  - src/lib/.gitkeep
  - src/features/history/components/LoadMoreArea.tsx
  - src/features/history/hooks/useScrollingDown.ts
  - src/features/history/filters.ts
  - src/features/history/hooks/useMaxDistance.ts
  - src/features/history/hooks/useUpdateActivity.ts
  - src/features/record/components/DateTimeField.tsx
  - src/features/record/components/EditRecordForm.tsx
  - src/components/Switch.tsx
  - src/features/history/types.ts
  - src/lib/formatActivity.ts
  - src/app/ActivityDetailRoute.tsx
  - src/features/record/components/MoodPicker.tsx
  - supabase/functions/api/routes/activities.ts
  - supabase/functions/api/routes/tags.ts
  - docs/conventions/git-workflow.md
  - package.json
  - src/styles/index.css
  - src/types/api/errors.ts
  - supabase/functions/api/services/account.ts
  - src/features/history/components/HistoryEmpty.tsx
  - src/features/history/api.sample.ts
  - src/features/history/components/MoodMark.tsx
  - src/components/ActivityTypePicker.tsx
  - src/features/history/hooks/useActivity.ts
  - docs/conventions/design-system.md
  - src/features/record/components/TypeSwitch.tsx
  - supabase/migrations/20261208010000_update_profiles_for_member_v2.sql
  - src/lib/units.ts
  - docs/conventions/react-patterns.md
  - src/features/history/components/LoadMoreTrigger.tsx
  - src/features/history/queryKeys.ts
  - src/hooks/useGoBack.ts
  - src/types/enums.ts
  - src/features/history/components/SegmentNotes.tsx
  - supabase/functions/api/services/tags.ts
  - supabase/functions/api/session.ts
  - supabase/functions/api/services/activityReads.ts
  - src/features/user/components/WeightInput.tsx
  - src/components/MonthCalendar.tsx
  - src/features/history/activityText.ts
  - src/features/history/components/ViewModeToggle.tsx
  - src/hooks/useMediaQuery.ts
  - src/app/providers.tsx
  - src/features/record/components/RecordFormCard.tsx
  - supabase/config.toml
  - supabase/functions/_shared/errors.ts
  - src/features/history/hooks/usePullRebound.ts
  - src/features/history/hooks/useScrolledDown.ts
  - supabase/migrations/20261208030000_create_password_reset_codes.sql
  - src/app/AppLayout.tsx
  - docs/HANDOFF.md
  - supabase/functions/_shared/activityStore.ts
  - src/features/history/hooks/useCreateActivity.ts
  - src/features/record/components/DatePickerSheet.tsx
  - src/components/Dialog.tsx
  - docs/specs/02-activity/recording.md
  - index.html
  - src/features/history/components/ActivityDetailPage.tsx
  - src/features/record/components/DetailField.tsx
  - src/features/user/components/UnitSystemPicker.tsx
  - src/lib/taipeiTime.ts
  - src/features/history/components/HistoryPage.tsx
  - src/components/RadioGroup.tsx
  - src/features/history/components/ActivityFrame.tsx
  - src/features/history/components/SearchOverlay.tsx
  - docs/specs/01-member/profile.md
  - src/features/history/components/DeleteConfirmDialog.tsx
  - src/lib/toastStore.ts
  - src/features/history/components/FilterSheet.tsx
  - src/features/history/components/DistanceRange.tsx
  - src/features/history/hooks/useSearchDraft.ts
  - src/types/api/activities.ts
  - src/features/history/.gitkeep
  - src/components/icons/SortIcon.tsx
  - supabase/functions/api/services/activityWrites.ts
  - src/features/history/components/SelectMark.tsx
  - src/features/history/hooks/useTags.ts
  - src/features/history/components/ActivityGrid.tsx
  - src/app/HistoryShell.tsx
  - src/features/history/components/ActivityList.tsx
  - src/components/HeaderScenery.tsx
  - src/components/icons/ShareIcon.tsx
  - src/features/history/components/SortMenu.tsx
  - src/features/history/components/dateHeading.ts
  - src/features/history/hooks/useHistoryFilters.ts
  - src/features/record/components/CreateRecordPage.tsx
  - src/features/record/components/WheelColumn.tsx
  - src/types/api/auth.ts
  - src/locales/zh-TW.ts
  - src/features/history/components/DateRangeSheet.tsx
  - src/components/AppShell.tsx
  - src/features/history/recentSearches.ts
  - src/types/user.ts
  - src/app/router.tsx
  - src/features/history/sort.ts
  - src/lib/timezone.ts
  - docs/conventions/issue.md
  - src/features/history/components/HistorySkeleton.tsx
  - src/app/HistoryRoute.tsx
  - src/components/icons/GridIcon.tsx
  - src/features/history/components/DetailStats.tsx
  - src/features/history/components/ShareMenu.tsx
  - supabase/templates/recovery.html
  - src/app/showcase/IconShowcase.tsx
  - src/components/EmptyState.tsx
  - src/features/record/.gitkeep
  - supabase/functions/api/app.ts
  - src/features/history/components/BackToTopButton.tsx
tests:
  - src/features/history/components/ActivityDetailPage.test.tsx
  - supabase/tests/profileAndNotifications.test.ts
  - src/features/history/components/HistoryPage.test.tsx
  - supabase/functions/api/openapi.test.ts
  - src/features/user/components/WeightInput.test.tsx
  - src/lib/formatActivity.test.ts
  - src/types/api/auth.test.ts
  - src/components/icons/Icon.test.tsx
  - src/components/RadioGroup.test.tsx
  - supabase/functions/api/app.test.ts
  - supabase/tests/helpers/api.ts
  - src/features/user/schemas.test.ts
  - src/types/enums.test.ts
  - src/test/intersection.ts
  - supabase/tests/accountDeletion.test.ts
  - supabase/tests/auth.test.ts
  - supabase/tests/rls.test.ts
  - src/app/HistoryShell.test.tsx
  - supabase/functions/api/services/auth.test.ts
  - src/components/AppShell.test.tsx
  - src/types/api/activities.test.ts
  - supabase/tests/helpers/fixtures.ts
  - src/features/history/api.sample.test.ts
  - src/components/States.test.tsx
  - src/features/record/components/EditRecordForm.test.tsx
  - src/test/setup.ts
  - supabase/tests/helpers/testUser.ts
  - src/lib/timezone.test.ts
  - src/components/HeaderScenery.test.tsx
  - src/features/history/components/RouteMap.test.tsx
  - src/lib/units.test.ts
  - supabase/tests/computeFunctions.test.ts
  - supabase/tests/importGpx.test.ts
  - supabase/tests/titlesMoodsTags.test.ts
  - src/features/record/components/CreateRecordPage.test.tsx
  - src/features/user/components/TimezoneSelect.test.tsx
  - src/features/user/components/UnitSystemPicker.test.tsx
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

---
### Requirement: List and batch database functions keep access limited to the owner

The list_activities function SHALL run with the caller's privileges and return only the caller's records (NFR-COM-02). The save_activity_batch function SHALL be executable only by the service role and SHALL apply all of its payloads in one transaction, rolling back every payload when any of them fails (FR-EDIT-10).

#### Scenario: list_activities returns only the caller's records

- **WHEN** user A calls list_activities with A's credentials while user B also has records
- **THEN** only A's records are returned

#### Scenario: save_activity_batch is not executable with frontend credentials and rolls back on failure

- **WHEN** an authenticated user calls save_activity_batch, and the service role calls it with a payload list whose second payload refers to a missing record
- **THEN** the authenticated call is rejected, and the service role call fails without applying the first payload

---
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
