## Purpose

Let users read their in-app notifications and control which ones they receive.

## ADDED Requirements

### Requirement: Notification center and unread count

The system SHALL list in-app notifications newest first with an unread mark and SHALL show the unread count on the navigation bell. (FR-NOTI-01, FR-NOTI-07, NFR-NOTI-02)

#### Scenario: AC-NOTI-01 new personal record notification

- **WHEN** the unread count is 0 and a personal record notification is created
- **THEN** the notification center has one more unread item and the bell shows 1

### Requirement: Mark as read

The system SHALL mark a notification as read when it is clicked and open its linked page, and SHALL offer marking all as read. (FR-NOTI-02, FR-NOTI-03)

#### Scenario: AC-NOTI-02 click an unread personal record notification

- **WHEN** the user clicks an unread personal record notification
- **THEN** it is marked as read and the detail of that record opens

#### Scenario: AC-NOTI-03 mark all as read

- **WHEN** there are 3 unread notifications and the user marks all as read
- **THEN** the bell count becomes zero

### Requirement: Notification settings

The system SHALL let the user toggle each type and choose channels, SHALL keep account security always on, and SHALL let the user set quiet hours. (FR-NOTI-04, FR-NOTI-05)

#### Scenario: AC-NOTI-05 account security cannot be turned off

- **WHEN** the user tries to turn off account security notifications on the settings page
- **THEN** the switch stays on and cannot be operated

### Requirement: 90 day retention

The system SHALL keep notifications for 90 days and remove them afterwards. (NFR-NOTI-05)

#### Scenario: AC-NOTI-08 notification older than 90 days

- **WHEN** a notification is 91 days old and the user opens the notification center
- **THEN** that notification is not shown
