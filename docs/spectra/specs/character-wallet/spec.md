# character-wallet Specification

## Purpose

Keep each user's coin and gem balances and their ledger on the server, let the user buy character items with coins, and grant coins for new activities. Every balance change is decided by the server and written in a single transaction.

## Requirements

### Requirement: Coin balance and ledger are kept on the server

The system SHALL keep each user's coin and gem balances on the server, never below zero, and SHALL write every balance change to an append-only ledger with its reason, related id and balance after the change (FR-SHOP-01, FR-SHOP-10, NFR-SHOP-01). Balances, prices and reward amounts SHALL be decided by the server only (NFR-SHOP-03, NFR-COIN-04).

#### Scenario: AC-SHOP-01 shop header shows both balances

- **GIVEN** 荷包蛋 1,280、鹹酥雞 12
- **WHEN** 開啟商店
- **THEN** 頂端顯示 1,280 與 12；預設在「購買服飾」分頁

#### Scenario: AC-SHOP-02 filtering the outfit tab by category

- **GIVEN** 在購買服飾分頁
- **WHEN** 點篩選「帽子」
- **THEN** 只顯示帽子類物品；點「全部」顯示全部

---
### Requirement: Buying an item with coins is a single idempotent transaction

The system SHALL let a user buy an unowned active accessory or special color with coins, including goal items (FR-COIN-10). Deducting coins, writing the ledger entry and adding ownership SHALL happen in one database transaction; a repeated request with the same request id SHALL be processed only once (FR-SHOP-04, FR-SHOP-09, NFR-SHOP-02). An owned item or an item not sold SHALL be rejected without charging (FR-SHOP-06). When coins are insufficient the purchase SHALL be refused and the shortfall shown; until gem top-up and exchange launch, only the shortfall SHALL be shown, with no exchange or top-up entry (FR-SHOP-05, FR-COIN-18).

#### Scenario: AC-SHOP-04 buying a baseball cap

- **GIVEN** 荷包蛋 1,280；棒球帽 90
- **WHEN** 點棒球帽，在確認視窗按確認
- **THEN** 荷包蛋變 1,190；棒球帽變「已擁有」；顯示成功提示與「立即穿戴」；流水新增一筆 -90

#### Scenario: AC-SHOP-06 not enough coins

- **GIVEN** 荷包蛋 50；圓框眼鏡 90
- **WHEN** 點圓框眼鏡
- **THEN** 確認視窗購買鈕不可按，顯示「還差 40 個」；餘額不變

#### Scenario: AC-SHOP-08 double-tapping confirm charges once

- **GIVEN** 荷包蛋足夠
- **WHEN** 在確認視窗連按兩次確認
- **THEN** 只扣款一次、只新增一筆流水

#### Scenario: AC-SHOP-09 buying an owned item again is rejected

- **GIVEN** 已擁有棒球帽
- **WHEN** 對購買 API 再送一次棒球帽
- **THEN** 回錯誤、不扣款、餘額不變

#### Scenario: AC-COIN-37 shortfall before top-up and exchange launch

- **GIVEN** 儲值與兌換尚未上線；荷包蛋 260，未擁有耳罩（300）
- **WHEN** 在商店點耳罩
- **THEN** 顯示「還差 40 個」；沒有兌換與儲值入口

---
### Requirement: New activities earn daily exercise and goal coins

When a newly created activity (GPS, file import or manual) is computed for the first time, the system SHALL total the moving time of that local date's activities that are not hidden or deleted, and grant 10 coins once per day when the total reaches 10 minutes, and 5 coins once per day when the user has an effective daily goal and the total reaches 10 minutes plus the goal (FR-COIN-01, FR-COIN-02, FR-COIN-03, FR-COIN-23). Only activities whose local date is within the last 7 days including today, in the user's current time zone, SHALL earn coins (FR-COIN-04). Edits, hiding, unhiding, deletion, restore and goal changes SHALL neither grant nor take back coins (FR-COIN-05), and activities created before launch SHALL not be granted retroactively (FR-COIN-22). Each grant, its balance change and ledger entry SHALL be written in one transaction, at most once per user, day and reward type even under concurrent requests (NFR-COIN-01, NFR-COIN-02). The result screen SHALL show the coins earned by the activity and why, or explain when the activity is older than 7 days, without sending a notification (FR-COIN-07).

#### Scenario: AC-COIN-01 first 10 minutes of the day

- **GIVEN** 未設定每日目標
- **WHEN** 手動新增今天的健走 10 分鐘
- **THEN** 荷包蛋 +10

#### Scenario: AC-COIN-02 exercise reward only once per day

- **GIVEN** 今天已獲得 10 個，未設定每日目標
- **WHEN** 再新增一筆 30 分鐘的跑步
- **THEN** 荷包蛋不變

#### Scenario: AC-COIN-03 both rewards from one activity

- **GIVEN** 每日目標 5 分鐘
- **WHEN** 新增今天的健走 15 分鐘
- **THEN** 荷包蛋 +15

#### Scenario: AC-COIN-04 goal reward from the second activity

- **GIVEN** 每日目標 10 分鐘，今天已有 10 分鐘的紀錄並獲得 10 個
- **WHEN** 新增一筆 10 分鐘的跑步
- **THEN** 合計 20 分鐘，荷包蛋再 +5

#### Scenario: AC-COIN-05 goal threshold includes the first 10 minutes

- **GIVEN** 每日目標 10 分鐘
- **WHEN** 新增今天的健走 15 分鐘
- **THEN** 合計未達 20 分鐘，荷包蛋只 +10

#### Scenario: AC-COIN-06 GPS and GPX activities earn coins

- **GIVEN** 未設定每日目標
- **WHEN** 分別在不同天以 GPS、GPX 匯入新增 10 分鐘以上的紀錄
- **THEN** 兩天各 +10

#### Scenario: AC-COIN-07 only the last 7 days earn coins

- **GIVEN** 今天是 12 月 17 日，未設定每日目標
- **WHEN** 匯入 12 月 11 日與 12 月 10 日各一筆 30 分鐘的紀錄
- **THEN** 只有 12 月 11 日的 +10

#### Scenario: AC-COIN-08 editing does not grant more

- **GIVEN** 每日目標 30 分鐘，今天有一筆 10 分鐘的紀錄並獲得 10 個
- **WHEN** 把紀錄時長改為 30 分鐘
- **THEN** 荷包蛋不變

#### Scenario: AC-COIN-09 delete and re-create does not grant again

- **GIVEN** 今天有一筆紀錄並獲得 10 個
- **WHEN** 刪除該紀錄，再新增相同內容的紀錄
- **THEN** 刪除後餘額不變；重新新增後餘額仍不變

#### Scenario: AC-COIN-10 lowering the goal does not grant

- **GIVEN** 每日目標 60 分鐘，今天已運動 30 分鐘並獲得 10 個
- **WHEN** 把每日目標改為 15 分鐘
- **THEN** 荷包蛋不變

#### Scenario: AC-COIN-12 result screen lists the rewards

- **GIVEN** 每日目標 5 分鐘
- **WHEN** 新增今天的健走 15 分鐘
- **THEN** 結果畫面顯示獲得 15 個，並列出運動獎勵 10、目標獎勵 5；通知中心沒有新增通知

#### Scenario: AC-COIN-38 a goal set today counts for today's next activity

- **GIVEN** 從未設定每日目標，今天已有一筆 10 分鐘的紀錄並獲得 10 個
- **WHEN** 設定每日目標 10 分鐘，再新增一筆 10 分鐘的跑步
- **THEN** 目標當天生效；新增後合計 20 分鐘，荷包蛋再 +5

#### Scenario: AC-COIN-39 a changed goal applies from tomorrow

- **GIVEN** 每日目標 10 分鐘（第一次設定，已生效），今天還沒有紀錄
- **WHEN** 改為 5 分鐘，再新增今天的健走 15 分鐘
- **THEN** 今天仍以 10 分鐘判斷，荷包蛋只 +10；首頁今日目標仍為 10 分鐘，設定頁顯示「明天起改為 5 分鐘」；隔天起目標為 5 分鐘
