# api-endpoints Specification

## Purpose

Define the backend endpoints that create, edit, hide, delete and restore activities, read trend aggregates, and request or cancel account deletion. It also defines the read endpoints for activities, profile, notifications and badges. Frontend features call all of them under /api/v1 through their api.ts interfaces, so validation, error codes and recomputation behave the same for every caller.

## Requirements

### Requirement: Activity write endpoints validate input and reject invalid records

The create-manual-activity and import-gpx endpoints SHALL reject a record whose duration is under 10 minutes (FR-REC-04). The import-gpx endpoint SHALL accept only GPX (XML) files up to 20 MB, SHALL reject files that are not GPX, are malformed, or contain external entity references, and SHALL create no record when rejecting (FR-REC-02, NFR-REC-03). Both endpoints SHALL accept an optional title, an optional mood (happy, neutral or sad) and an optional list of the user's tag ids (FR-REC-13, FR-REC-14, FR-REC-15). A title SHALL be 1–120 characters after trimming; when no title is sent the endpoint SHALL store the default title "{period}的{type}", where the period is 白天 from 07:00 to before 15:30, 黃昏 from 15:30 to before 19:00 and 夜晚 from 19:00 to before 07:00 of the start time in the record's timezone, and the type is 健走, 跑步 or 自行車. A tag id that is not the user's SHALL be rejected with error code invalid_request. Every rejection SHALL return an error with a stable error code.

#### Scenario: AC-REC-02 manual entry of 8 minutes is rejected

- **WHEN** the manual entry form is submitted with a duration of 8 minutes
- **THEN** the endpoint returns error code duration_too_short and no activity row is created

#### Scenario: AC-REC-04 invalid uploads are rejected without creating a record

- **WHEN** a .jpg file, a corrupted GPX file, and a 25 MB file are each uploaded on the import page
- **THEN** each upload returns its matching error and no activity row is created

##### Example: upload rejections

| Upload | Error code | Activity rows created |
| --- | --- | --- |
| photo.jpg | invalid_file_type | 0 |
| corrupted GPX (truncated XML) | invalid_gpx | 0 |
| 25 MB GPX | file_too_large | 0 |
| GPX containing a DOCTYPE with an external entity | invalid_gpx | 0 |

#### Scenario: AC-REC-10 a run started at 18:00 gets the dusk title

- **WHEN** a user in Asia/Taipei creates a manual run starting at 18:00 without sending a title
- **THEN** the stored title is 黃昏的跑步

#### Scenario: AC-REC-11 the period boundaries include the lower bound

- **WHEN** a user in Asia/Taipei creates manual walks starting at 06:59, 07:00, 15:30 and 19:00 without sending titles
- **THEN** the stored titles are 夜晚的健走, 白天的健走, 黃昏的健走 and 夜晚的健走 in that order

##### Example: default title periods

| Start time (Asia/Taipei) | Stored title |
| --- | --- |
| 06:59 | 夜晚的健走 |
| 07:00 | 白天的健走 |
| 15:30 | 黃昏的健走 |
| 19:00 | 夜晚的健走 |

#### Scenario: AC-REC-12 a title over 120 characters or a blank title is rejected

- **WHEN** a manual record is created with a 121-character title, and separately with a title of only spaces
- **THEN** both return error code invalid_request and no activity row is created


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
### Requirement: GPX import preserves the file time range and warns about duplicates

The import-gpx endpoint SHALL parse the track points after the user selects the activity type, SHALL store the start time and duration taken from the file (FR-REC-02), and SHALL warn about a possible duplicate when the imported time range overlaps an existing, not-deleted activity of the same user, creating the record only after the caller confirms (FR-REC-03).

#### Scenario: AC-REC-03 a 45-minute GPX keeps its start time and duration

- **WHEN** a 45-minute GPX file is imported as a run
- **THEN** the created activity's start time and duration equal those in the file

#### Scenario: AC-REC-06 re-importing the same file warns about a possible duplicate

- **WHEN** a GPX file that was already imported is imported again
- **THEN** the endpoint returns error code possible_duplicate without creating a record, and a second call with the confirmation flag creates the record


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
### Requirement: Activity edits are validated, logged and recomputed

The update-activity endpoint SHALL allow changing the activity type, note, title, mood and tags for every record, and start time, duration, distance and ascent only for manual records (FR-EDIT-01, FR-EDIT-02, FR-EDIT-03, FR-EDIT-11). It SHALL reject an edit that leaves the record under 10 minutes (FR-EDIT-04), SHALL reject a blank title or a title over 120 characters and keep the stored title (FR-EDIT-11), SHALL write an ActivityEdit row with each changed field's before and after values (FR-EDIT-05, FR-EDIT-11), SHALL recompute the record and the later records of the same local day, update the DailySummary, and call the badge evaluation hook when the type, time, duration, distance or ascent changes (FR-EDIT-06, FR-EFF-04), SHALL NOT recompute when only the title, mood, tags or note change (FR-EDIT-11), SHALL NOT change the stored title when the type or start time changes (FR-EDIT-11), and SHALL reject a save based on an outdated version of the record (NFR-EDIT-02).

#### Scenario: AC-EDIT-01 changing the type is recomputed and logged

- **WHEN** a walk record with a GPS track has its type changed to run and saved
- **THEN** a new snapshot with reason edit is created, editedAt is set, and an ActivityEdit row records type before walk and after run

#### Scenario: AC-EDIT-02 track-derived fields are read-only

- **WHEN** an update for a GPS or imported record includes a new distance or ascent
- **THEN** the endpoint returns error code field_read_only and the record is unchanged

#### Scenario: AC-EDIT-03 shortening a manual record under 10 minutes is rejected

- **WHEN** a 30-minute manual record has its duration changed to 5 minutes and saved
- **THEN** the endpoint returns error code duration_too_short and the record is unchanged

#### Scenario: AC-EDIT-04 editing the earlier record updates the same day

- **WHEN** two records exist on the same day and the earlier one's duration is changed
- **THEN** the later record gets a new snapshot with reason recompute, the day's DailySummary kcal equals the sum of both records' new kcal, and the badge evaluation hook is called

#### Scenario: AC-EDIT-08 a save based on an outdated version is rejected

- **WHEN** two tabs open the same record for editing and save one after the other
- **THEN** the later save returns error code conflict and the earlier change is kept

#### Scenario: AC-EDIT-09 changing the mood keeps kcal and is logged

- **WHEN** a record whose mood is neutral has its mood changed to happy and saved
- **THEN** the kcal is unchanged, no new snapshot is created, and an ActivityEdit row records mood before neutral and after happy

#### Scenario: AC-EDIT-11 changing the type keeps the title

- **WHEN** a manual record titled 白天的健走 has its type changed to run and saved
- **THEN** the title is still 白天的健走

#### Scenario: AC-EDIT-12 a blank title is rejected and the title is kept

- **WHEN** a run starting at 18:00 titled 晨間慢跑 is saved with an empty title
- **THEN** the endpoint returns error code invalid_request and the title is still 晨間慢跑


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
### Requirement: Hide, delete and restore keep aggregates consistent

The hide, unhide, delete and restore endpoints SHALL update the record's hidden or deletedAt state, SHALL recompute the later records of the same local day in start-time order, and SHALL update the DailySummary of that local day so it excludes hidden and deleted records (FR-EFF-04). Unhide and restore recompute the same way as hide and delete, because the daily soft cap depends on which records count toward the day. The endpoints SHALL exclude hidden and deleted records from trends and personal records (FR-EDIT-07, FR-EDIT-08). A record deleted 30 days ago or earlier SHALL NOT be returned in the recently deleted list and SHALL NOT be restorable.

#### Scenario: AC-EDIT-05 hiding the longest record removes it from personal records

- **WHEN** the record holding the longest distance is hidden and then unhidden
- **THEN** while hidden the trends and personal records exclude it, and after unhiding they include it again

#### Scenario: AC-EFF-04 deleting the earlier record recomputes the later one

- **WHEN** two records exist on the same local day and the earlier one is deleted
- **THEN** the later record gets a new snapshot with reason recompute and the day's DailySummary excludes the deleted record

##### Example: every state change on the earlier record recomputes the later one

| Action on the earlier record | New recompute snapshot for the later record | Earlier record counted in DailySummary |
| --- | --- | --- |
| hide | yes | no |
| unhide | yes | yes |
| delete | yes | no |
| restore | yes | yes |

#### Scenario: AC-EDIT-06 a deleted record can be restored

- **WHEN** a record is deleted and then restored from recently deleted
- **THEN** after deletion it is absent from the activity list and the recently deleted list returns it with its remaining days, and after restoring it is back in the activity list

#### Scenario: AC-EDIT-07 a record deleted 30 days ago cannot be restored

- **WHEN** the recently deleted list is opened for a record deleted 30 days ago
- **THEN** the record is not returned and the restore endpoint returns error code not_found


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
### Requirement: Trend endpoints return period totals, weekly kcal and personal records

The trend read functions SHALL return, for a week or a month, total kcal, moving time, distance per activity type, activity count and active days, together with the previous period of the same length (FR-TRD-01, FR-TRD-02); kcal per week stacked by activity type (FR-TRD-03); and personal records including longest distance, longest duration, largest ascent, fastest 5 km run, and current and longest streak of weeks meeting the weekly goal (FR-TRD-04, FR-TRD-06). Hidden and deleted records SHALL be excluded. The create and import endpoints SHALL report which personal records the new record broke (FR-TRD-05).

#### Scenario: AC-TRD-01 weekly totals compare with last week

- **WHEN** 3 records exist this week and 2 last week and the weekly trend is requested
- **THEN** the response contains this week's totals and the change from last week

#### Scenario: AC-TRD-02 monthly totals compare with last month

- **WHEN** the trend is requested for the month period
- **THEN** every metric is computed for this month and compared with last month

#### Scenario: AC-TRD-03 one week's kcal by type

- **WHEN** records span several weeks and one week's bar is requested
- **THEN** the response contains that week's kcal per activity type and the total

#### Scenario: AC-TRD-04 a 12 km record breaks the 10 km longest distance

- **WHEN** the current longest distance is 10 km and a 12 km record is created
- **THEN** the create response marks the longest distance record as broken and the personal records return 12 km

#### Scenario: AC-TRD-05 hiding the 12 km record falls back to 10 km

- **WHEN** the longest record is 12 km, the second longest is 10 km, and the 12 km record is hidden
- **THEN** the personal records return 10 km as the longest distance

#### Scenario: AC-TRD-06 four completed weeks count as a streak of 4

- **WHEN** the weekly goal is 3, the previous 4 weeks each met it, and this week has 1 record so far
- **THEN** the current streak of weeks is 4

#### Scenario: AC-TRD-07 a missed week resets the current streak

- **WHEN** the weekly goal is 3, 4 consecutive weeks met it, and last week had only 2 records
- **THEN** the current streak is 0 and the longest streak stays 4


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
### Requirement: Account deletion endpoints verify the password and allow cancelling

The delete-account endpoint SHALL require the current password, SHALL set deletionRequestedAt and sign out every session of the user (FR-ACC-02, NFR-ACC-01). The cancel-deletion endpoint SHALL clear deletionRequestedAt for a signed-in user in the pending period so all records remain visible (FR-ACC-03). The request and cancel times SHALL be kept as deletionRequestedAt and in the Supabase Auth audit log (NFR-ACC-04).

#### Scenario: AC-ACC-03 confirming deletion with the password signs the user out

- **WHEN** a signed-in user enters the password and confirms account deletion
- **THEN** deletionRequestedAt is set, the response contains the deletion date 30 days later, and the user's sessions are signed out

##### Example: wrong password

- **GIVEN** a signed-in user whose password is "correct-pass1"
- **WHEN** the delete-account endpoint is called with "wrong-pass1"
- **THEN** it returns error code invalid_password and deletionRequestedAt stays null

#### Scenario: AC-ACC-04 cancelling deletion restores the account

- **WHEN** a user in the pending deletion period signs in and cancels deletion
- **THEN** deletionRequestedAt is cleared and all records remain readable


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
### Requirement: Activity list and detail endpoints return the signed-in user's records

The activity list endpoint SHALL return the signed-in user's not-deleted records from newest to oldest, 20 per page with a cursor for the next page (FR-HIST-01, FR-HIST-02), SHALL filter by activity type (FR-HIST-03), SHALL filter by one or more tag ids returning records that have any of them (FR-HIST-08), and SHALL exclude hidden records unless includeHidden is set, marking hidden records when included (FR-HIST-04). Each list item SHALL include the title and mood but not the tags; the detail SHALL include the title, mood and tags (FR-HIST-09). The detail endpoint SHALL return the record, its current snapshot's kcal breakdown, its segments with their status, and its edit history (FR-DTL-01..04), and SHALL return error code not_found for a record that does not exist, belongs to another user, or was deleted (NFR-COM-02). No response SHALL contain an effort field (FR-EFF-05).

#### Scenario: AC-HIST-01 25 records are returned as 20 and then 5

- **WHEN** a user with 25 records requests the activity list, then requests the next page with the returned cursor
- **THEN** the first page has the newest 20 records and a next cursor, and the second page has the remaining 5 and no next cursor

#### Scenario: AC-HIST-02 filtering by run returns only runs

- **WHEN** a user with run and walk records requests the list filtered by run
- **THEN** every returned record has type run

#### Scenario: AC-HIST-03 hidden records appear only when requested

- **WHEN** a user with one hidden record requests the list without and then with includeHidden
- **THEN** the first response excludes it, and the second includes it with hidden set to true

#### Scenario: AC-HIST-05 filtering by tags returns records with any selected tag

- **WHEN** a user has 5 records, 2 tagged 晨跑, 1 tagged 間歇 and 2 without tags, and requests the list filtered by 晨跑 and then by 晨跑 and 間歇
- **THEN** the first response has 2 records and the second has 3

#### Scenario: AC-HIST-06 the list shows title and mood and the detail adds tags

- **WHEN** a record titled 黃昏的跑步 with mood happy and the tag 晨跑 is requested in the list and in the detail
- **THEN** both return the title 黃昏的跑步 and mood happy, only the detail returns the tag 晨跑

#### Scenario: AC-DTL-01 the kcal breakdown adds up to the record's kcal

- **WHEN** the detail of a computed record is requested
- **THEN** the values match the list item and the kcal breakdown subtotals sum to the record's kcal

#### Scenario: AC-DTL-02 an over-speed segment is returned with its status

- **WHEN** the detail of a record with an over-speed segment is requested
- **THEN** that segment is returned with status over_speed

#### Scenario: AC-DTL-03 the edit history shows the type change

- **WHEN** the detail of a record changed from walk to run is requested
- **THEN** editedAt is set and the edit history contains type before walk and after run with the edit time

#### Scenario: AC-DTL-04 another user's record returns 404

- **WHEN** account A requests the detail of a record owned by account B
- **THEN** the response is HTTP 404 with error code not_found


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
### Requirement: Profile endpoints read and update the signed-in user's profile

The profile endpoints SHALL return and update nickname, gender, height, weight, timezone, unit system, default activity type and weekly goal (FR-PROF-01, FR-PROF-03..06), SHALL reject a weight outside 20–200 kg or a height outside 100–250 cm with error code invalid_request and leave the profile unchanged, and SHALL leave existing records' kcal unchanged when the weight changes (FR-PROF-02). The profile SHALL NOT contain an avatar or a birth year, and the avatar endpoints SHALL NOT exist. Every time the weekly goal is set, at character creation or by an update, the system SHALL record a weekly goal change whose effective week starts on the Monday of the current week in the user's timezone; several changes within one week SHALL leave only the last one for that week (FR-PROF-06, FR-TRD-06).

#### Scenario: AC-PROF-01 a new nickname is returned at once

- **WHEN** the nickname is changed to 小明
- **THEN** the update response and the next profile read both return 小明

#### Scenario: AC-PROF-02 a weight change affects only later records

- **WHEN** the weight is changed from 60 kg to 65 kg after a run was recorded, and an identical run is then created
- **THEN** the new run's snapshot uses 65 kg and the earlier run's kcal is unchanged

#### Scenario: AC-PROF-03 a weight of 0 or 500 or a height of 300 is rejected

- **WHEN** the profile is updated with a weight of 0, and separately 500, and separately with a height of 300
- **THEN** all return error code invalid_request and the weight and height are unchanged

#### Scenario: AC-PROF-05 changing the weekly goal records the change for this week

- **WHEN** a user whose weekly goal is 3 changes it to 4
- **THEN** a weekly goal change with count 4 and this week's Monday as its effective week is recorded, and the change recorded for earlier weeks still says 3

##### Example: two changes in one week

- **GIVEN** a user in Asia/Taipei whose weekly goal 3 was recorded effective from 2026-11-30
- **WHEN** on 2026-12-08 the goal is changed to 4 and then to 5
- **THEN** the weekly goal changes are (2026-11-30, 3) and (2026-12-07, 5)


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
### Requirement: Notification endpoints list, mark read and keep account security on

The notification list endpoint SHALL return the signed-in user's notifications newest first with an unread count (FR-NOTI-01). Marking one notification or all notifications as read SHALL update the unread count (FR-NOTI-02, FR-NOTI-03). The notification settings endpoint SHALL keep the account security type enabled for every channel even if the request turns it off (FR-NOTI-04).

#### Scenario: AC-NOTI-02 reading a notification marks it read

- **WHEN** an unread notification is marked as read
- **THEN** the list returns it with readAt set and the unread count decreases by 1

#### Scenario: AC-NOTI-03 marking all as read clears the count

- **WHEN** a user with 3 unread notifications marks all as read
- **THEN** the unread count is 0

#### Scenario: AC-NOTI-05 account security notifications cannot be turned off

- **WHEN** the notification settings are saved with the account security type turned off
- **THEN** the saved settings still have the account security type enabled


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
### Requirement: The badge list endpoint returns active badges with the user's earned time

The badge list endpoint SHALL return every active badge with its category, description and condition, the signed-in user's earned time for earned badges, and a progress value that is null until badge rules are implemented, and SHALL filter by name (FR-BADGE-01..03).

#### Scenario: earned and unearned badges are returned with their earned time

- **WHEN** a user who earned one of two active badges requests the badge list
- **THEN** the earned badge has earnedAt set, the other has earnedAt null, and draft or archived badges are not returned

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
### Requirement: Tag endpoints let users find, create and delete their own tags

The tag endpoints SHALL list only the signed-in user's tags, filtered by a search text that the tag name contains (FR-REC-15). Creating a tag SHALL trim the name, SHALL accept 1–20 characters, and SHALL return the existing tag instead of creating a new one when the user already has a tag whose name is the same ignoring English letter case (FR-REC-15). Tags SHALL NOT be renamed. Deleting a tag SHALL remove it from every record that has it and SHALL keep those records (FR-EDIT-12).

#### Scenario: AC-REC-13 searching finds an existing tag and a new name creates a tag

- **WHEN** a user with the tag 晨跑 searches for 晨, and then creates the tag 間歇
- **THEN** the search returns 晨跑, and 間歇 is created as a new tag

#### Scenario: AC-REC-14 creating an existing name returns the existing tag

- **WHEN** a user with the tag 晨跑 creates a tag named 晨跑
- **THEN** the response is the existing tag 晨跑 and the user still has exactly one tag named 晨跑

##### Example: names that match an existing tag

| Existing tag | Name sent | Result |
| --- | --- | --- |
| 晨跑 | 晨跑 | existing 晨跑 returned |
| Run | " run " | existing Run returned |
| 晨跑 | 晨跑2 | new tag 晨跑2 created |

#### Scenario: AC-EDIT-10 deleting a tag removes it from every record

- **WHEN** the tag 晨跑 used by 3 records is deleted
- **THEN** none of the 3 records has the tag 晨跑 and all 3 records are still in the activity list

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
### Requirement: Activity list endpoints search, filter and sort with stable cursor pages

The activity list endpoint and the recently deleted endpoint SHALL accept the same conditions and SHALL return only records that match all of them (FR-HIST-16, FR-EDIT-13): a keyword matched case-insensitively and partially against the title and tag names, or only against tag names when it starts with `#`, ignoring surrounding whitespace and treating an empty keyword as no search (FR-HIST-08, FR-HIST-12); one or more activity types returning records of any selected type, where selecting all three types returns the same records as no type filter (FR-HIST-03); one or more moods returning records with any selected mood and excluding records without a mood (FR-HIST-13); a distance lower and upper bound in metres, both inclusive, excluding records without a distance when either bound is set (FR-HIST-14); a from and to date compared with the record's local start date, both inclusive (FR-HIST-06); and includeHidden (FR-HIST-04). The endpoints SHALL sort by start time newest first by default, or by start time oldest first, distance or kcal in either direction; records without the sort value SHALL come last, and equal values SHALL be ordered by start time newest first (FR-HIST-15). Pages SHALL hold 20 records by default and the next cursor SHALL continue the requested order without duplicates or omissions across pages (FR-HIST-02, FR-HIST-15). A cursor created for a different sort SHALL be rejected with error code invalid_request.

#### Scenario: AC-HIST-09 adding types widens the result and all three types equal no filter

- **WHEN** a user with one run, one walk and one ride requests the list filtered by run, then by run and walk, then by run, walk and ride
- **THEN** the responses have 1, 2 and 3 records, and the last response equals the unfiltered list

#### Scenario: AC-HIST-10 the date range includes both days by local start date

- **WHEN** a user with records starting at 12/1 23:30, 12/2 00:10, 12/3 23:50 and 12/4 00:00 Taiwan time requests the list from 12/2 to 12/3
- **THEN** only the records starting at 12/2 00:10 and 12/3 23:50 are returned

#### Scenario: AC-HIST-11 a keyword matches titles and tags, and a leading # matches only tags

- **WHEN** a user has records titled 晨間慢跑 without tags, 黃昏的跑步 tagged 晨跑 and 白天的健走 without tags, and searches 晨 and then #晨
- **THEN** searching 晨 returns the first two records and searching #晨 returns only the record tagged 晨跑

#### Scenario: AC-HIST-12 moods are combined with any-match and records without a mood are excluded

- **WHEN** a user with one happy, one sad and one record without a mood filters by happy and then by happy and sad
- **THEN** the first response has 1 record, the second has 2, and the record without a mood appears in neither

#### Scenario: AC-HIST-13 a distance range is inclusive and excludes records without a distance

- **WHEN** a user with records of 3 km, 5 km, 8 km and a manual record without a distance requests 3–5 km and then requests without distance bounds
- **THEN** the first response has the 3 km and 5 km records and the second has all 4 records

#### Scenario: AC-HIST-15 sorting by distance ascending pages without duplicates and puts missing distances last

- **WHEN** a user with 25 records, one without a distance, requests the list sorted by distance ascending and follows the next cursor
- **THEN** the two pages hold 20 and 5 records ordered by distance from shortest to longest, no record appears twice or is missing, and the record without a distance is last

#### Scenario: AC-HIST-16 combined filters and sort return only matching records in order

- **WHEN** a user with run and walk records with happy and sad moods requests type run, mood happy, sorted by kcal descending
- **THEN** only happy runs are returned, ordered by kcal from highest to lowest

---
### Requirement: The max distance endpoint returns the user's longest record distance

The max distance endpoint SHALL return the largest distance in metres among the signed-in user's not-deleted records, including hidden records, and SHALL return 0 when the user has no record with a distance (FR-HIST-14).

#### Scenario: AC-HIST-14 the longest distance includes hidden records and excludes deleted ones

- **WHEN** a user whose longest not-deleted record is a hidden 12.34 km record, and who also has a deleted 20 km record, requests the max distance
- **THEN** the response is 12340 metres, and a user without records gets 0

---
### Requirement: The recently deleted endpoint supports the list conditions and remaining days

The recently deleted endpoint SHALL return only the signed-in user's records deleted less than 30 days ago, each with its remaining days, using the same conditions, sorting and cursor pages as the activity list, and SHALL NOT return records that are not deleted (FR-EDIT-08, FR-EDIT-13).

#### Scenario: AC-EDIT-17 filtering recently deleted by run returns only deleted runs

- **WHEN** a user with a deleted 5 km run, a deleted walk and a not-deleted run requests recently deleted filtered by run, sorted by distance descending
- **THEN** only the deleted run is returned with its remaining days, and the not-deleted run is not returned

---
### Requirement: Batch delete and batch restore change all records in one transaction without versions

The batch delete endpoint SHALL move every requested record to recently deleted and the batch restore endpoint SHALL restore every requested record, without checking record versions, in one database transaction in which a failure leaves every record unchanged (FR-EDIT-08, FR-EDIT-10, NFR-EDIT-02). Each changed record SHALL get its own edit history entry, and later records of the affected days and the daily summaries SHALL be recomputed (FR-EDIT-05, FR-EFF-04). Batch delete SHALL return error code not_found and change nothing when any id does not exist or belongs to another user, and SHALL skip records already deleted without error (NFR-COM-02). Batch restore SHALL return error code not_found and change nothing when any id does not exist, belongs to another user, or was deleted 30 days ago or more.

#### Scenario: AC-EDIT-13 batch delete moves the selected records to recently deleted

- **WHEN** a user with 3 records batch deletes 2 of them
- **THEN** the list returns only the third record, recently deleted returns the 2 records with remaining days, and each of the 2 records has one edit entry for the deletion

#### Scenario: AC-EDIT-14 batch restore fails as a whole when one record expired

- **WHEN** a user batch restores records A and B where B was deleted 30 days ago or more
- **THEN** the response is not_found and neither A nor B is restored

#### Scenario: AC-EDIT-15 batch delete ignores record versions

- **WHEN** a user batch deletes two records, one of which was edited after the list was loaded so its version changed
- **THEN** both records are deleted and no conflict is returned

#### Scenario: AC-EDIT-16 a failure on the second record leaves both records and the daily kcal unchanged

- **WHEN** two records on the same day are deleted in one batch transaction and the write for the second record fails
- **THEN** both records remain in the list and the day's kcal total is unchanged

#### Scenario: AC-EDIT-18 batch delete rejects another user's record and skips already deleted records

- **WHEN** user A with record X and deleted record Y batch deletes X and user B's record Z, then batch deletes X and Y
- **THEN** the first response is not_found and X and Z are unchanged; the second succeeds, X moves to recently deleted and Y is unchanged
