## Purpose

Lets a signed-in user buy popcorn chicken (gems) with real money through the ECPay AioCheckOut credit-card flow, and credits the wallet only from a verified ECPay payment notification, so that redelivered, forged, or mismatched notifications never change a balance.

## ADDED Requirements

### Requirement: Gem pack catalog

The shop's gem tab SHALL offer exactly five fixed packs of 30, 50, 100, 150 and 300 gems, priced at 1 TWD per gem, each showing its price and a "購買" button; pressing it SHALL create an order and send the browser to the ECPay payment page (FR-SHOP-07). The order amount SHALL be computed by the backend from the pack size and SHALL NOT be taken from the client (NFR-SHOP-03).

#### Scenario: AC-SHOP-10 gem tab shows five packs

- **WHEN** the user is on the 購買鹹酥雞 tab and views the packs
- **THEN** the tab shows five packs of 30, 50, 100, 150 and 300 gems, each with its price and a "購買" button

##### Example: pack prices

| Pack (gems) | Price (TWD) |
| ----------- | ----------- |
| 30          | 30          |
| 50          | 50          |
| 100         | 100         |
| 150         | 150         |
| 300         | 300         |

### Requirement: Credit gems only from a confirmed payment

The system SHALL credit gems only when it processes a verified ECPay payment notification for a pending order; in the same database transaction it SHALL mark the order paid, add the pack's gems to the wallet, and append one wallet ledger entry with reason `gem_purchase` referencing the order (FR-SHOP-08, FR-SHOP-10). A failed or canceled payment SHALL NOT credit gems, and the shop SHALL explain the result to the user (FR-SHOP-08).

#### Scenario: AC-SHOP-11 completed payment credits gems

- **WHEN** a user with 12 gems buys the 30-gem pack and completes payment on the payment page
- **THEN** after returning to the shop the gem balance is 42 and the ledger has a new +30 entry

#### Scenario: AC-SHOP-12 canceled payment does not credit gems

- **WHEN** a user with 12 gems buys the 30-gem pack but cancels on the payment page
- **THEN** the user returns to the shop, the shop explains that payment was not completed, and the gem balance stays 12

### Requirement: Processing state while the notification is pending

When the user returns to the shop after paying and the order is still pending because the payment notification has not arrived, the shop SHALL show "處理中" and SHALL NOT show a failure; once the notification is processed the shop SHALL show the updated balance (FR-SHOP-08, NFR-SHOP-05).

#### Scenario: AC-SHOP-18 notification arrives after return

- **WHEN** a pending 30-gem order is paid, the user returns to the shop, and the notification has not arrived yet
- **THEN** the shop shows "處理中" and no failure, and after the notification arrives the balance updates

### Requirement: Redelivered notifications credit once

The system SHALL de-duplicate payment notifications by ECPay trade number and merchant order number, so one order is credited at most once no matter how many times ECPay redelivers its notification (FR-SHOP-11).

#### Scenario: AC-SHOP-13 duplicate success notification

- **WHEN** a 30-gem order has already been credited and the payment service sends the same order's success notification again
- **THEN** no second credit is made and the gem balance does not change

### Requirement: Validate payment notifications before crediting

The system SHALL verify a payment notification's CheckMacValue before handling it; a notification with an invalid CheckMacValue, an amount that differs from the order amount, an `RtnCode` other than 1, or `SimulatePaid` equal to 1 in the production environment SHALL NOT credit gems (FR-SHOP-15). An invalid CheckMacValue SHALL be answered with a failure response; a handled notification SHALL be answered with the plain text `1|OK`.

#### Scenario: AC-SHOP-16 invalid check value

- **WHEN** a 30-gem order is pending and a success notification with an invalid CheckMacValue arrives
- **THEN** the system responds with a failure, does not credit gems, and the order stays pending

#### Scenario: AC-SHOP-17 amount mismatch

- **WHEN** a 30-gem order is pending and a success notification with amount 50 arrives
- **THEN** no gems are credited and the order does not become paid
