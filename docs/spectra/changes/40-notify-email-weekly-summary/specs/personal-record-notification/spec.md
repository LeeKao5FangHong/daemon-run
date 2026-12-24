## Purpose

Tell the user in the notification center when a newly saved activity breaks one of their personal records, and take them to that activity when they open the notification.

## ADDED Requirements

### Requirement: Breaking a personal record creates an in-app notification (FR-NOTI-01, FR-NOTI-02, FR-NOTI-07)

When a new activity is saved through manual entry, GPX import or GPS upload and it breaks at least one personal record, the system SHALL create one `personal_record` notification through the shared notification creation function, so the user's notification settings and the 24-hour limit per type apply. The notification link SHALL be `/history/<activityId>` of that activity. When the activity breaks several records, the system SHALL create a single notification that names all of them. A failure to create the notification SHALL NOT fail the activity save.

#### Scenario: AC-NOTI-01 new personal record adds an unread notification

- **WHEN** the unread count is 0 and the user saves a new activity that breaks a personal record
- **THEN** the notification center has one more unread notification and the bell shows 1

#### Scenario: AC-NOTI-02 opening the personal record notification shows the activity

- **WHEN** the user has one unread personal record notification and clicks it
- **THEN** the notification is marked as read and the detail page of that activity opens

#### Scenario: Activity that breaks no record creates no notification

- **WHEN** the user saves a new activity that breaks no personal record, including the user's first activity
- **THEN** no `personal_record` notification is created
