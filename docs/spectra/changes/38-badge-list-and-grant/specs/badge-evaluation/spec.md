## Purpose

Awards badges automatically when a user's records reach a condition. After every record change it re-evaluates all active badges, grants each badge at most once, logs every grant and revoke, shows the earned badge on the result screen and sends an in-app notification.

## ADDED Requirements

### Requirement: Badges are evaluated after every record change

After a record is created, imported, edited, hidden, unhidden, deleted or restored, and after its calculation finishes, the system SHALL re-evaluate every active count and streak badge for that user within 2 seconds, counting only records that are neither hidden nor deleted (FR-BADGE-04, NFR-BADGE-01). Each grant and each revoke SHALL be written to the grant log with the badge, the reason, the triggering record and the time (FR-BADGE-06).

#### Scenario: AC-BADGE-01 a new record completes a badge

- **GIVEN** the user has run 98 km in total and has not earned 「跑步 100 公里」
- **WHEN** a 3 km run is added
- **THEN** the badge is granted, the result screen plays the earned animation, and the badge list shows it as earned with its earned time

#### Scenario: AC-BADGE-05 hiding a record lowers progress

- **GIVEN** the user has run 98 km in total, including one 5 km record
- **WHEN** that 5 km record is hidden
- **THEN** the progress of 「跑步 100 公里」 becomes 93 / 100 km

#### Scenario: every grant is logged

- **WHEN** a badge is granted
- **THEN** the grant log holds one grant entry with the user, the badge, the reason and the triggering record

### Requirement: Consecutive weeks count weeks with at least one activity

A rule with metric `active_weeks` SHALL count consecutive weeks, Monday to Sunday by the activity's local date, that each have at least one counted activity; a current week without activity SHALL NOT break the run (same rule as FR-TRD-06). The badge SHALL be granted when any run reaches the threshold. Before it is earned, the progress SHALL be the current run.

#### Scenario: four weeks in a row

- **GIVEN** the user recorded at least one activity in each of the previous four weeks and none this week
- **WHEN** badges are evaluated
- **THEN** a four-week badge is granted

#### Scenario: the run is broken

- **GIVEN** the user has an unearned weekly badge and no activity this week or last week
- **WHEN** the badge list is read
- **THEN** the progress of that badge is 0

### Requirement: A badge is never granted twice

The system SHALL grant a given badge to a given user at most once, enforced by a database unique key, and SHALL NOT play the animation or send a notification for a badge that is already earned (NFR-BADGE-02).

#### Scenario: AC-BADGE-03 a second qualifying record

- **GIVEN** the user already earned 「跑步 100 公里」
- **WHEN** another run is added
- **THEN** no new grant is created and no animation is played

### Requirement: Earned badges are announced on the result screen and by notification

When a record produces new badges, the result screen SHALL show them one after another and offer a link to the badge list, and the system SHALL send an in-app notification naming every newly earned badge through the notification module (FR-BADGE-05). A notification failure SHALL NOT make saving the record fail. When the system asks for reduced motion, the badges SHALL fade in without animation (NFR-COM-07).

#### Scenario: AC-BADGE-02 two badges at once

- **GIVEN** two badges are each one record short of being earned
- **WHEN** a record that completes both is added
- **THEN** the animation shows the first badge, then the second

#### Scenario: AC-BADGE-07 reduced motion

- **GIVEN** the system has reduced motion turned on
- **WHEN** a new badge is earned
- **THEN** the badge fades in and no motion animation plays
