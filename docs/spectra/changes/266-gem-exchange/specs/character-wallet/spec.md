## ADDED Requirements

### Requirement: Gems are exchanged for coins in a single idempotent transaction

The system SHALL let a user exchange gems for coins one way only, at the server-defined rate of 1 gem : 1 coin; the amount SHALL be an integer of at least 1 and at most the current gem balance (FR-COIN-09, NFR-COIN-04). Deducting gems, adding coins and writing two ledger entries (one per currency, both with reason `exchange` and the same exchange id as related id) SHALL happen in one database transaction; a repeated request with the same request id SHALL exchange only once (NFR-COIN-03). When gems are insufficient the exchange SHALL be refused with an error that says gems are insufficient, and both balances SHALL stay unchanged; a failed exchange SHALL be explained and retryable (FR-COIN-18, NFR-COM-08). Exchanged coins SHALL NOT be written as coin grants, so they do not count toward the fried-egg cumulative progress (FR-COIN-27).

#### Scenario: AC-COIN-14 exchanging 40 gems

- **GIVEN** 鹹酥雞 50、荷包蛋 20，匯率 1:1
- **WHEN** 兌換 40 個並確認
- **THEN** 鹹酥雞 10、荷包蛋 60；兩種幣的流水各新增一筆

#### Scenario: AC-COIN-15 not enough gems

- **GIVEN** 鹹酥雞 30
- **WHEN** 輸入兌換 40 個
- **THEN** 不能兌換，說明鹹酥雞不足；餘額不變

#### Scenario: AC-COIN-20 double-tapping confirm exchanges once

- **GIVEN** 鹹酥雞 50、荷包蛋 0，匯率 1:1
- **WHEN** 兌換 30 個時連按兩次確認
- **THEN** 只兌換一次：鹹酥雞 20、荷包蛋 30

#### Scenario: AC-COIN-26 exchanging a single gem

- **GIVEN** 鹹酥雞 50、荷包蛋 0，匯率 1:1
- **WHEN** 開啟兌換，輸入 1 個並確認
- **THEN** 輸入上限為 50；兌換後鹹酥雞 49、荷包蛋 1
