## Purpose

Let a user look back over their own activity records as a list, newest first, and narrow it by activity type or tags, or reveal hidden records.

## ADDED Requirements

### Requirement: History list shows records newest first

By default the history list SHALL show records ordered by start time from newest to oldest. Each record SHALL show its title, kcal, average pace for walk and run or average speed for ride, activity type, date with start and end time, distance, mood and an entry to its details, and selecting it SHALL open the record (FR-HIST-01, NFR-COM-10). A value that does not exist SHALL be shown as "—" and SHALL NOT be shown as 0. Kcal SHALL be rounded to an integer only for display and the frontend SHALL NOT compute it. Date and time SHALL be shown in the browser time zone while no user time zone preference is available.

#### Scenario: AC-HIST-01 newest records come first

- **WHEN** the history list is opened by a user with 25 records (「有 25 筆紀錄」「開啟歷史列表並捲到底」)
- **THEN** the newest record is listed first, as part of 「先顯示最新 20 筆，捲到底再載入其餘 5 筆」

##### Example: ride, run and manual walk in a browser set to Asia/Taipei

| Type | startedAt | endedAt | distanceM | avgSpeedMps | kcal | Displayed |
| ---- | --------- | ------- | --------- | ----------- | ---- | --------- |
| ride | 2026-12-14T23:49:00Z | 2026-12-15T07:48:00Z | 86400 | 5 | 102 | 102 kcal, 18.0 km/h, 2026.12.15, 07:49 - 15:48, 86.40 km |
| run | 2026-12-10T23:00:00Z | 2026-12-10T23:32:00Z | 4800 | 2.5 | 257.6 | 258 kcal, 6'40" /km, 2026.12.11, 07:00 - 07:32, 4.80 km |
| walk | 2026-12-03T23:30:00Z | 2026-12-04T00:00:00Z | null | null | 90 | 90 kcal, —, 2026.12.04, 07:30 - 08:00, — |

### Requirement: History list loads in batches of 20

The history list SHALL load 20 records at a time and SHALL load the next batch automatically when the user scrolls to the bottom (FR-HIST-02).

#### Scenario: AC-HIST-01 scrolling loads the rest

- **WHEN** 「有 25 筆紀錄」 and the user 「開啟歷史列表並捲到底」
- **THEN** 「先顯示最新 20 筆，捲到底再載入其餘 5 筆」

### Requirement: Reaching the bottom is acknowledged with a rebound

While more records exist, the end of the list SHALL show 「滑到底啦 >< 正在努力尋找資料中...」. On the next line a downward arrow SHALL be shown only while the user is scrolling down. When the scrolling has finished at the bottom, or about 300 ms after the bottom is reached without a finger held down, the arrow SHALL be replaced by a spinning loading indicator, the list SHALL rebound, and the next batch SHALL be requested after a short pause of about 1 second, with the message and indicator staying until the batch arrives. Pulling up at the bottom on a touch device SHALL move the list with resistance and SHALL spring back on release. The movement SHALL be omitted when the user prefers reduced motion. Nothing SHALL be shown when no more records exist.

#### Scenario: reaching the bottom with more records

- **WHEN** a user with 45 records scrolls down to the bottom of the first 20 and stops
- **THEN** the downward arrow shown during scrolling is replaced by the loading indicator, and after the pause 40 records are listed

#### Scenario: finger still dragging

- **WHEN** the bottom is reached while the finger is still dragging
- **THEN** the arrow stays and the next batch is not requested until the finger is lifted

#### Scenario: pulling up at the bottom

- **WHEN** the user drags a finger upward at the bottom of the list and releases
- **THEN** the list follows the finger by a shorter distance and returns to its place

### Requirement: Returning to the history list loads it again

When the user leaves the history list and opens it again, the list SHALL request the records again starting from the first batch.

#### Scenario: back from the home page

- **WHEN** a user who has loaded 25 records goes to the home page and returns
- **THEN** the first batch is requested again and 20 records are listed

### Requirement: History list shows title and mood but no tags

Each record in the history list SHALL show its title and mood and SHALL NOT show its tags (FR-HIST-09). The mood SHALL have a text alternative (NFR-COM-06). A record without a mood SHALL show nothing in that place.

#### Scenario: AC-HIST-06 record with title, mood and tag

- **WHEN** 「有一筆標題「黃昏的跑步」、心情開心、標籤「晨跑」的紀錄」 and the history list part of 「開啟列表與詳情」 is performed
- **THEN** the list shows the title and mood and not the tag, as the list half of 「兩處都顯示標題與心情；標籤只在詳情顯示」

### Requirement: Empty history offers to add a record

When there are no records, the history list SHALL show an empty state with a 「新增紀錄」 button (FR-HIST-05).

#### Scenario: AC-HIST-04 new account

- **WHEN** 「新帳號沒有紀錄」 and the user 「開啟列表」
- **THEN** 「顯示空狀態與「新增紀錄」按鈕」

### Requirement: Loading and failures are communicated

The history list SHALL show a skeleton when loading takes longer than 300 ms, and SHALL describe a failure in plain language with a retry action and without an error code (NFR-COM-08). A failure while loading a later batch SHALL keep the records already shown.

#### Scenario: NFR-COM-08 next batch fails

- **WHEN** loading the second batch fails and the user activates 「重試」
- **THEN** the first batch stays visible and the second batch is requested again

### Requirement: History list switches between list and grid

The history page SHALL provide a button that switches between a list view and a two-column grid view, with the list view as default, and switching SHALL keep the applied filters (FR-HIST-10). Each grid card SHALL show the title in at most two lines, kcal, pace or speed, activity type, date with start and end time, distance and mood, SHALL NOT show tags, and selecting it SHALL open the record (FR-HIST-11).

#### Scenario: AC-HIST-07 switching views keeps the filter

- **WHEN** 「清單檢視已篩選「跑步」」 and the user 「按檢視切換按鈕，再按一次」
- **THEN** 「先改為卡片檢視且仍只顯示跑步紀錄，再按一次回到清單檢視」

#### Scenario: AC-HIST-08 grid card content

- **WHEN** 「有一筆標題「黃昏的跑步」、心情開心、標籤「晨跑」、距離 5 km 的紀錄」 and the user 「切換到卡片檢視，點選該卡片」
- **THEN** 「卡片顯示標題、熱量、配速、類型、日期與起訖時間、距離、心情，不顯示標籤；點選後開啟該筆詳情」

### Requirement: History page header stays in place

The history page SHALL show a header with a back action, the title 「運動紀錄查詢」, a search field, the view switch and the 「建立」, 「選取」 and sort buttons. Only the record area SHALL scroll; the header and the desktop navigation SHALL NOT move (NFR-COM-05). 「建立」 SHALL open the new record page. The search field SHALL accept text without filtering the records yet. 「篩選」 SHALL be disabled until its function exists.

#### Scenario: NFR-COM-05 header actions

- **WHEN** the history page is opened and the user activates 「建立」
- **THEN** the new record page opens, while filter and select are disabled and the search field accepts text

#### Scenario: scrolling the records

- **WHEN** the user scrolls the history page
- **THEN** the records move and the header stays where it was

### Requirement: History list can be sorted

The sort button SHALL show the current order and SHALL open a menu with the other choices among 「新到舊」, 「舊到新」, 「熱量高」, 「熱量低」, 「速度快」 and 「速度慢」. 「新到舊」 SHALL be the default and order by start time newest first, 「舊到新」 by start time oldest first, 「熱量高」 and 「熱量低」 by kcal, 「速度快」 and 「速度慢」 by average speed. Records without the value SHALL be listed last. The order SHALL apply across all batches, and switching views SHALL keep it.

#### Scenario: choosing the highest kcal first

- **WHEN** the user opens the sort menu and chooses 「熱量高」
- **THEN** the menu closes, the button shows 「熱量高」 and the records are requested from the first batch in that order

##### Example: speed order with a record lacking speed

| Order | avgSpeedMps of records | Listed |
| ----- | ---------------------- | ------ |
| 速度快 | 2.5, none, 5, 1.4 | 5, 2.5, 1.4, none |
| 速度慢 | 2.5, none, 5, 1.4 | 1.4, 2.5, 5, none |

### Requirement: Records can be selected and deleted

Activating 「選取」 SHALL start a selection mode with a 「刪除」 button to its right, without moving 「選取」, and a grey mask over the screen, above which only the records, 「選取」 and 「刪除」 remain. Records SHALL be shown at 50% opacity, and activating a record SHALL select it at full opacity instead of opening it; activating it again SHALL deselect it. 「刪除」 SHALL be disabled while nothing is selected. It SHALL ask for confirmation, and the records SHALL be deleted only after the user confirms. Activating 「選取」 again or pressing Escape SHALL leave the mode and clear the selection. A failed deletion SHALL be described in plain language and keep the selection. After a deletion the records SHALL remain scrollable, including with the keyboard.

#### Scenario: select, deselect and confirm

- **WHEN** the user starts selecting, activates two records, activates one of them again, then activates 「刪除」 and confirms
- **THEN** only the record still selected is deleted and the list is requested again

#### Scenario: cancel the confirmation

- **WHEN** the user activates 「取消」 in the confirmation
- **THEN** nothing is deleted and the selection is kept

### Requirement: Desktop layout follows its own design

At desktop width the history page SHALL show the title, a search row whose total width equals one card, a second row of create, select and sort controls, and date headings as designed, and SHALL NOT show the gradient or back button; the show-hidden switch stays at the top of the record area.

#### Scenario: Grid date sections

- **WHEN** the grid is sorted by start time
- **THEN** cards run left to right without breaking at a new date, the heading sits above the first card of each date, and a vertical divider separates it from the previous card unless it starts a row

#### Scenario: Date headings

- **WHEN** the list is sorted by start time
- **THEN** records are grouped under headings reading today, yesterday or the date

### Requirement: Reaching the end of all records is acknowledged

When every record has been loaded, the history list SHALL show a message saying the end was reached and rebound when the user scrolls to the bottom, without loading anything.

#### Scenario: Scrolling to the end

- **WHEN** all records are loaded and, at the bottom of the list, the user pulls down by more than 30 px in one gesture
- **THEN** the list rebounds once and the end message appears below the last record only during the rebound, then the list rests at the last record; no arrow and no spinner is shown

#### Scenario: One gesture, one rebound

- **WHEN** the user keeps pulling during the rebound, or pulls less than 30 px
- **THEN** the list does not rebound again until the gesture has paused for about 250 ms; a pull under 30 px does not rebound

#### Scenario: Failed to load more

- **WHEN** loading the next batch failed
- **THEN** the failure message with retry is shown and the end message is not

### Requirement: The mobile header shows mountains and clouds

On the mobile layout the gradient behind the header SHALL show the mountain illustration enlarged and lowered so that only the peaks show, and clouds as white lines at 30% opacity that appear at random, drift slowly from left to right and fade out. Clouds SHALL have varied lengths and SHALL appear randomly in front of or behind the mountains. Clouds SHALL NOT be shown when the user prefers reduced motion.

#### Scenario: Header scenery

- **WHEN** the history list is opened on the mobile layout
- **THEN** the mountain illustration is present in the header gradient and clouds appear over time

### Requirement: The top of the list offers a hidden-records switch and a way back to the top

At the very top of the record area the history list SHALL show a switch labelled 「顯示已隱藏」, off by default, that scrolls away together with the records. Turning it on SHALL include hidden records and store the choice in the address (`hidden=1`). As soon as the hidden-records switch has scrolled out of view, a white button with the dropdown icon flipped upside down and the text 「回最頂」 below it SHALL appear; pressing it SHALL return the record area to its top, and it SHALL disappear at the top.

#### Scenario: Show hidden records

- **WHEN** the user turns on 「顯示已隱藏」
- **THEN** hidden records are listed (each marked 「已隱藏」) and the switch stays on after returning from a detail page

#### Scenario: Back to top

- **WHEN** the switch has scrolled out of view and the user presses 「回最頂」
- **THEN** the record area scrolls to its top and the button disappears

