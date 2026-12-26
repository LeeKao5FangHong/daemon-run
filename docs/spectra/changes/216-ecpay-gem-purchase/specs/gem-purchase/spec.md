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

The system SHALL credit gems only when it processes a verified ECPay payment notification for a pending order; in the same database transaction it SHALL mark the order paid, add the pack's gems to the wallet, and append one wallet ledger entry with reason `gem_purchase` referencing the order (FR-SHOP-08, FR-SHOP-10). A failed or canceled payment SHALL NOT credit gems, and the shop SHALL explain the result to the user in a dialog (FR-SHOP-08). Because the ECPay payment page has no cancel button, a cancel is the user leaving the payment page with the browser's back button; the shop SHALL remember the order it just sent to ECPay and, when the user comes back without a result, SHALL check that order and explain that payment was not completed if it is still pending.

#### Scenario: AC-SHOP-11 completed payment credits gems

- **WHEN** a user with 12 gems buys the 30-gem pack and completes payment on the payment page
- **THEN** after returning to the shop a dialog says the purchase is complete, the gem balance is 42 and the ledger has a new +30 entry

#### Scenario: AC-SHOP-12 canceled payment does not credit gems

- **WHEN** a user with 12 gems buys the 30-gem pack and presses the browser's back button on the payment page without paying
- **THEN** the user is back in the shop, a dialog explains that payment was not completed, and the gem balance stays 12

### Requirement: Processing state while the notification is pending

When the user returns to the shop after paying and the order is still pending because the payment notification has not arrived, the shop's result dialog SHALL show "處理中" and SHALL NOT show a failure; once the notification is processed the same dialog SHALL change to purchase complete and the shop SHALL show the updated balance (FR-SHOP-08, NFR-SHOP-05).

#### Scenario: AC-SHOP-18 notification arrives after return

- **WHEN** a pending 30-gem order is paid, the user returns to the shop, and the notification has not arrived yet
- **THEN** the dialog shows "處理中" and no failure, and after the notification arrives it shows purchase complete and the balance updates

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

### Requirement: Purchase result notifications

When the system credits a gem order from a verified success notification, or marks a pending gem order failed, it SHALL add one in-app notification of type `gem_purchase` in the same database transaction, linking to `/shop?tab=gem` (FR-NOTI-12). A success notification SHALL state the pack size and the new gem balance; a failure notification SHALL state that nothing was charged. Redelivered notifications for the same order and result SHALL NOT add another notification. These notifications SHALL NOT be limited by the one-per-type-per-24-hours rule or delayed by quiet hours, and SHALL NOT be possible to turn off (FR-NOTI-04).

#### Scenario: AC-NOTI-15 successful payment leaves a notification

- **WHEN** a user with 12 gems and no unread notifications buys the 30-gem pack and the payment succeeds
- **THEN** the notification center has one new unread notification "已購買 30 個鹹酥雞，目前共 42 個" that opens the shop's gem tab

#### Scenario: AC-NOTI-16 failed payment leaves a notification

- **WHEN** a 30-gem order is pending for a user with 12 gems and ECPay sends a payment failure notification
- **THEN** the notification center has one new notification saying the payment failed and nothing was charged, and the gem balance stays 12

#### Scenario: AC-NOTI-17 every purchase is notified once

- **WHEN** a user already received a gem purchase notification today, buys the 50-gem pack and pays, and ECPay then redelivers the first order's success notification
- **THEN** the notification center has exactly one more notification, for the 50-gem purchase

#### Scenario: AC-NOTI-18 gem purchase notifications cannot be turned off

- **WHEN** the user is on the notification settings page and tries to turn off gem purchase notifications
- **THEN** the switch stays on and cannot be operated, and saving preferences keeps the type enabled
