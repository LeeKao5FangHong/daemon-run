# auth-api Specification

## Purpose

Define the sign-up, sign-in, sign-out, password reset and credential change endpoints under /api/v1/auth and /api/v1/me. The frontend never talks to Supabase Auth directly, so these endpoints own the account rules: generic failure messages, lockout after repeated failures, and re-entering the current password before sensitive changes.

## Requirements

### Requirement: Sign-in keeps the session in HttpOnly cookies for 30 days and locks after repeated failures

The sign-in endpoint SHALL set the session in HttpOnly, Secure cookies that frontend JavaScript cannot read (NFR-AUTH-04), SHALL keep the user signed in for 30 days counted from the last use, renewing the 30 days whenever a request renews the session (FR-AUTH-06, FR-AUTH-07), SHALL return the same error code invalid_credentials for a wrong password and for an unknown email (NFR-AUTH-02), and SHALL lock the account for 15 minutes after 5 consecutive failures, rejecting even the correct password during the lock with error code account_locked (NFR-AUTH-03). The correct password for an account whose email is not verified SHALL return error code email_not_verified, set no session, and not count as a failure.

#### Scenario: AC-AUTH-07 the session survives closing the browser for up to 29 days

- **WHEN** a user signs in with the correct email and password
- **THEN** the response sets HttpOnly and Secure session cookies whose refresh cookie lasts 30 days, and a request carrying those cookies returns the signed-in user

#### Scenario: AC-AUTH-08 a wrong password and an unknown email get the same error

- **WHEN** sign-in is attempted with a wrong password, and separately with an email that has no account
- **THEN** both return HTTP 401 with error code invalid_credentials and identical response bodies

#### Scenario: AC-AUTH-09 the fifth consecutive failure locks the account for 15 minutes

- **WHEN** an account has failed sign-in 4 times in a row, a fifth wrong password is sent, and then the correct password is sent
- **THEN** the correct password returns error code account_locked and no session cookie is set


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
### Requirement: Sign-out ends the session

The sign-out endpoint SHALL revoke the refresh token and clear the session cookies, so that later requests with the old cookies are rejected (FR-AUTH-08).

#### Scenario: AC-AUTH-10 after sign-out no record can be read

- **WHEN** a signed-in user signs out and then requests the activity list with the cookies held before sign-out
- **THEN** the request returns error code unauthorized and no record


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
### Requirement: Sign-up step one creates an unverified account and sends a verification email

The sign-up endpoint SHALL accept nickname, email and password only (FR-AUTH-01), SHALL validate the email format and a password of at least 8 characters containing both letters and digits (FR-AUTH-05), SHALL create an account whose email is not yet verified, SHALL keep the nickname with that account until character creation, SHALL send a verification email, and SHALL NOT sign the user in or create a profile (FR-AUTH-03, AC-AUTH-05). An email whose account is already verified SHALL return error code email_taken and change nothing (FR-AUTH-04). An email whose account exists but is not verified SHALL have that account deleted and created again from the new nickname and password, with a new verification email; an unverified account that already has a profile (data created before this change) SHALL instead be treated as registered and return email_taken. A resend endpoint SHALL send the verification email again for an unverified account, SHALL answer HTTP 204 for any email, and SHALL return error code rate_limited when Supabase Auth refuses to send again so soon (FR-AUTH-03).

#### Scenario: AC-AUTH-03 an email that is already registered is reported at step one

- **WHEN** sign-up step one is submitted with an email whose account is verified
- **THEN** the endpoint returns error code email_taken, no account is created, and the existing account's password is unchanged

#### Scenario: AC-AUTH-02 a weak password is rejected

- **WHEN** sign-up step one is submitted with a 7-character password, or with a password of only letters, or with a password of only digits
- **THEN** the endpoint returns error code invalid_request and no account is created

#### Scenario: AC-AUTH-05 step one creates the account and sends the verification email without signing in

- **WHEN** sign-up step one is submitted with a valid nickname, email and password
- **THEN** the endpoint returns HTTP 202, an unverified account exists for that email, one verification email is sent to it, and the response sets no session cookie

#### Scenario: an unverified registration is replaced by a new step one

- **WHEN** sign-up step one is submitted twice with the same email and different passwords, without verifying in between
- **THEN** both return HTTP 202, only one account exists for that email, and it holds the nickname and password from the second submission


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
### Requirement: The verification link signs the user in and leads to character creation

The verify-email endpoint SHALL accept the token from the verification link, SHALL mark the email verified, SHALL sign the user in by setting the session cookies, and SHALL return the current user with hasProfile false so that the frontend shows the registration success screen (FR-AUTH-03, FR-AUTH-13, AC-AUTH-06). An expired or already used token SHALL return error code verification_link_invalid and set no cookie. The verification link SHALL point to the frontend and SHALL expire after 30 minutes. The verification link SHALL open the registration success page on the same frontend origin from which sign-up step one or the resend request was submitted, when that origin is one of the redirect URLs allowed by the Supabase Auth configuration; otherwise the link SHALL use the configured site URL. The verification email SHALL NOT contain the Supabase project domain.

#### Scenario: AC-AUTH-06 the verification link signs the user in

- **WHEN** the verify-email endpoint is called with the token from the verification email
- **THEN** the response sets the session cookies and returns the user with emailVerified true and hasProfile false

#### Scenario: AC-AUTH-06 the verification link returns to the frontend where sign-up was submitted

- **WHEN** sign-up step one or the resend request is submitted from a frontend origin
- **THEN** the verification email links to the registration success page on that origin when the origin is an allowed redirect URL, and on the configured site URL otherwise

##### Example: link base by request origin

| Request origin | Allowed redirect URL | Link opens |
| --- | --- | --- |
| https://daemon-run.vercel.app | yes | https://daemon-run.vercel.app/register/verified?token_hash=… |
| http://localhost:5173 | yes | http://localhost:5173/register/verified?token_hash=… |
| https://unknown.example.com | no | http://localhost:5173/register/verified?token_hash=… (site URL) |
| no Origin header | — | http://localhost:5173/register/verified?token_hash=… (site URL) |

#### Scenario: a used verification link is rejected

- **WHEN** the verify-email endpoint is called a second time with the same token
- **THEN** it returns error code verification_link_invalid and sets no session cookie

---
### Requirement: Character creation creates the profile once after the email is verified

The create-profile endpoint SHALL require a signed-in user whose email is verified, SHALL require gender (male, female or undisclosed), height 100–250 cm and weight 20–200 kg, SHALL take the timezone from the request, SHALL use the nickname given at step one, and SHALL create the profile with the default unit system, default activity type walk and weekly goal 3 (FR-AUTH-02, FR-AUTH-05, FR-AUTH-13). A missing or out-of-range field SHALL return error code invalid_request and create nothing. A user who already has a profile SHALL get error code conflict. The current-user responses (session, sign-in, verify-email) SHALL include hasProfile so the frontend can send a verified user without a profile to character creation. Endpoints that need the profile SHALL return error code profile_required until it exists.

#### Scenario: AC-AUTH-04 missing or out-of-range character fields are rejected

- **WHEN** character creation is submitted without a gender, or without a height or weight, or with a height of 300, or with a weight of 500
- **THEN** each returns error code invalid_request and no profile is created

#### Scenario: AC-AUTH-14 completing character creation creates the profile

- **WHEN** a verified user without a profile submits gender, a height of 170 and a weight of 60
- **THEN** the endpoint returns HTTP 201 with the profile holding the step-one nickname, and the session endpoint then returns hasProfile true

#### Scenario: AC-AUTH-05 an unverified account cannot create the profile

- **WHEN** an account that has not verified its email tries to sign in and create the profile
- **THEN** sign-in returns error code email_not_verified, no session cookie is set, and no profile exists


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
### Requirement: Password reset uses a six-digit code with limited lifetime and attempts

The forgot-password endpoint SHALL return the same HTTP 204 response whether or not the email has an account, SHALL send a 6-digit code only to a registered email, and SHALL return error code rate_limited for any email when a code was requested for it less than 60 seconds earlier (FR-AUTH-09, NFR-AUTH-02). The verify-code endpoint SHALL accept the email and code; a code is valid for 30 minutes, once, and until 3 wrong attempts. A wrong code SHALL return error code code_invalid with the remaining attempts; an expired, used or exhausted code SHALL return error code code_expired. A correct code SHALL allow exactly one new password to be set through the reset endpoint, which SHALL return code_expired when no code was verified. After the reset the old password SHALL stop working, the new password SHALL work, and every session of the account SHALL be signed out.

#### Scenario: AC-AUTH-11 forgot password answers the same for registered and unknown emails

- **WHEN** forgot password is submitted with a registered email, and separately with an unregistered email
- **THEN** both return HTTP 204 with the same body, and only the registered email is sent a code

#### Scenario: AC-AUTH-12 an expired, used or exhausted code is rejected

- **WHEN** the verify-code endpoint is called with a code requested more than 30 minutes ago, or with a code already used, or after 3 wrong attempts
- **THEN** it returns error code code_expired and the password is unchanged

#### Scenario: AC-AUTH-15 a wrong code reports the remaining attempts

- **WHEN** the verify-code endpoint is called twice with a wrong code while the code is still valid
- **THEN** the first returns error code code_invalid with remainingAttempts 2 and the second with remainingAttempts 1

#### Scenario: AC-AUTH-16 a new code cannot be requested within 60 seconds

- **WHEN** forgot password is submitted for the same email twice within 60 seconds, and again after 60 seconds
- **THEN** the second request returns error code rate_limited and sends nothing, and the third returns HTTP 204 and sends a new code

#### Scenario: AC-AUTH-13 the new password replaces the old one

- **WHEN** the correct code is verified and the reset endpoint is called with a new password
- **THEN** sign-in with the old password returns invalid_credentials and sign-in with the new password succeeds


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
### Requirement: Changing the password requires the current password

The change-password endpoint SHALL require the current password and SHALL return error code invalid_password without changing anything when it is wrong (FR-ACC-01, NFR-ACC-01). The new password SHALL follow the sign-up rules (FR-AUTH-05). Changing the password SHALL sign out the user's other sessions (NFR-ACC-02).

#### Scenario: AC-ACC-01 a wrong current password leaves the password unchanged

- **WHEN** the change-password endpoint is called with a wrong current password
- **THEN** it returns error code invalid_password and sign-in with the original password still succeeds

#### Scenario: AC-ACC-02 changing the password signs out the other session

- **WHEN** the same account is signed in on two sessions and the password is changed from one of them
- **THEN** the next request from the other session returns error code unauthorized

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
### Requirement: Authentication emails are sent from the project's own sending domain

The verification email, the resent verification email and the password reset code email SHALL be sent by Supabase Auth through the Resend SMTP service from the address noreply@daemon-run.app with the sender name "daemon run" (FR-AUTH-03, FR-AUTH-06, FR-AUTH-09). These emails SHALL reach any email address, not only members of the Supabase project, and SHALL arrive within 1 minute (NFR-AUTH-06). The sending domain SHALL publish SPF, DKIM and DMARC records (NFR-NOTI-03). The verification email SHALL use the template supabase/templates/confirmation.html and the password reset code email SHALL use supabase/templates/recovery.html, which shows the six-digit code. The Resend API key SHALL be supplied from the environment variable RESEND_API_KEY and SHALL NOT be stored in the repository.

#### Scenario: AC-AUTH-05 the verification email arrives within 1 minute

- **WHEN** sign-up step one is submitted with a valid nickname, email and password, using an email address that is not a member of the Supabase project
- **THEN** that inbox receives the verification email from noreply@daemon-run.app within 1 minute, and the email does not contain the Supabase project domain

#### Scenario: AC-AUTH-11 only a registered email receives the reset code email

- **WHEN** forgot password is submitted with a registered email, and separately with an unregistered email
- **THEN** only the registered inbox receives the email, and it shows the six-digit code with its 30-minute lifetime, single use and 3 wrong attempts limit

#### Scenario: AC-AUTH-17 an unverified user can resend the verification email from sign-in

- **WHEN** a registered but unverified user signs in with the correct password and then presses resend
- **THEN** sign-in is refused with error code email_not_verified, and the inbox receives a new verification email within 1 minute

#### Scenario: the sending domain passes SPF, DKIM and DMARC

- **WHEN** a verification email sent through Resend is inspected in the recipient's mailbox (for example Gmail "Show original")
- **THEN** SPF, DKIM and DMARC all report pass for daemon-run.app
