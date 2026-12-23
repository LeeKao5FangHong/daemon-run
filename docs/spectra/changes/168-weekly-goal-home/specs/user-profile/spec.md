## ADDED Requirements

### Requirement: Weekly goal can be set in the goal section (FR-PROF-07)

The goal section of the settings SHALL show the weekly goal, the number of days per week the user wants to exercise, and SHALL let the user change it to a whole number from 1 to 7 in the goal adjustment dialog. A new user's weekly goal SHALL be 1. A day SHALL count as exercised when it has at least one record that is neither hidden nor deleted, regardless of the daily goal.

#### Scenario: AC-PROF-07 a new user's weekly goal shows 1 day

- **WHEN** a newly registered user opens the goal section
- **THEN** the weekly goal shows 1 day

#### Scenario: AC-PROF-08 the first weekly goal change takes effect at once

- **GIVEN** a newly registered user whose weekly goal is the default 1 day
- **WHEN** the user changes it to 3 days and saves
- **THEN** the goal section shows 3 days at once and still shows 3 days after a reload

### Requirement: Goal changes after the first take effect in the next period (FR-PROF-06, FR-PROF-08)

The first daily goal an account ever sets SHALL take effect the same day, and the first change of the weekly goal from its default SHALL take effect the same week. Every later change, including cancelling the daily goal, SHALL take effect from tomorrow for the daily goal and from next Monday for the weekly goal. While a change has not taken effect, the goal section SHALL show the value in effect together with 「明天起改為 X 分鐘」, 「明天起取消」 or 「下週起改為 X 天」, and a second save before the effective date SHALL replace the pending value. The home page and the streak of weeks SHALL use only the values in effect.

#### Scenario: AC-PROF-06 the first daily goal shows at once

- **GIVEN** a newly registered user whose daily goal is not set
- **WHEN** the user sets 30 minutes and saves
- **THEN** the goal section shows 30 minutes at once and the home page counts today against 30 minutes

#### Scenario: AC-PROF-05 a later daily goal change shows as pending

- **GIVEN** the daily goal is 30 minutes and it is not the first setting
- **WHEN** the user changes it to 45 minutes and saves
- **THEN** the goal section shows 30 minutes with 「明天起改為 45 分鐘」 and the home page still counts today against 30 minutes

#### Scenario: AC-PROF-09 a later weekly goal change shows as pending

- **GIVEN** the weekly goal was changed once and is 3 days
- **WHEN** the user changes it to 5 days and saves
- **THEN** the goal section shows 3 days with 「下週起改為 5 天」 and this week is still counted against 3 days

#### Scenario: AC-PROF-10 cancelling the daily goal shows as pending

- **GIVEN** the daily goal is 30 minutes
- **WHEN** the user cancels the goal and saves
- **THEN** the goal section shows 30 minutes with 「明天起取消」 and the home page still shows today's progress against 30 minutes

#### Scenario: AC-PROF-11 saving again before the change takes effect replaces it

- **GIVEN** the daily goal is 30 minutes with 「明天起改為 45 分鐘」 pending
- **WHEN** the user changes it to 60 minutes and saves
- **THEN** the goal section shows 30 minutes with 「明天起改為 60 分鐘」

#### Scenario: AC-PROF-12 setting the daily goal again after cancelling shows as pending

- **GIVEN** the user once set 30 minutes and the cancellation has taken effect
- **WHEN** the user sets 20 minutes and saves
- **THEN** the goal section shows the goal as not set with 「明天起改為 20 分鐘」
