## Purpose

Frontend of the character system: the My Character page, wardrobe and shop, and applying the saved look to the mascot.

## ADDED Requirements

### Requirement: Entries to My Character and Shop

The home page SHALL have a large "我的角色" button and the menu drawer SHALL list "我的角色" and "商店"; the My Character page SHALL have a "商店" entry at the top right (FR-CHAR-01, FR-CHAR-02, FR-CHAR-03).

#### Scenario: AC-CHAR-01 open My Character from home and menu

- **WHEN** a signed-in user activates the large button on the home page
- **THEN** the My Character page opens, and the menu drawer also lists "我的角色" and "商店"

### Requirement: Wardrobe categories

The wardrobe SHALL show tabs for color, face, hat and accessory. Each accessory tab SHALL start with "不佩戴" and list the active items of its category; at most one item per category is worn and different categories can be worn together (FR-CHAR-05, FR-CHAR-06).

#### Scenario: AC-CHAR-02 new user defaults

- **WHEN** a new user opens the wardrobe and views the face, hat and accessory tabs
- **THEN** "不佩戴" is the first cell and is selected in all three, and the preview uses the default color with no accessory

#### Scenario: AC-CHAR-03 wear in two categories

- **WHEN** the user owns 棒球帽 and 小芽, picks them in the hat and accessory tabs and saves
- **THEN** the preview and the saved mascot wear both

#### Scenario: AC-CHAR-04 same category replaces

- **WHEN** the user wears 棒球帽 and owns 運動頭帶, picks 運動頭帶 in the hat tab and saves
- **THEN** 棒球帽 is replaced and only 運動頭帶 is worn

#### Scenario: AC-CHAR-05 take off one category

- **WHEN** the user wears 圓框眼鏡, picks "不佩戴" in the face tab and saves
- **THEN** no face item is worn and the other categories are unchanged

### Requirement: Color selection

The color tab SHALL list all colors; the default color is the current mascot color and special colors are selectable only after they are unlocked, never purchasable (FR-CHAR-04, FR-CHAR-08).

#### Scenario: locked color cannot be picked

- **WHEN** the user taps a color that is not owned
- **THEN** it is not selected and its unlock condition is shown

### Requirement: Save and leave

The wardrobe preview SHALL update immediately on selection, the look SHALL be written only after "儲存", and leaving with unsaved changes SHALL ask whether to discard (FR-CHAR-07, NFR-CHAR-01, NFR-COM-08). A failed save SHALL keep the selection and allow retry.

#### Scenario: AC-CHAR-06 discard unsaved hat

- **WHEN** the user changed the hat without saving and presses back
- **THEN** a confirmation asks whether to discard, and choosing discard keeps the original look

#### Scenario: save failure keeps selection

- **WHEN** saving fails
- **THEN** an error with retry is shown and the draft is kept

### Requirement: Unowned items show how to get them

An item that is not owned SHALL NOT be wearable. A purchase item SHALL show its price and a link to the shop; an unlock item SHALL show its condition and progress (FR-CHAR-08, NFR-COM-06).

#### Scenario: AC-CHAR-07 unlock progress

- **WHEN** the user does not own 皇冠 (unlock: collect 20 badges) and has 12, and taps it in the hat tab
- **THEN** it is not worn and the condition with progress "12 / 20" is shown

#### Scenario: AC-CHAR-08 go to shop

- **WHEN** the user does not own 棒球帽 (purchase) and taps it in the hat tab
- **THEN** it is not worn, the price and "前往商店" are shown, and activating it opens the shop

### Requirement: Look applies to every signed-in mascot screen

The saved look SHALL be applied to every mascot shown after sign-in (home, menu drawer, GPS gate, live record, result, loading, empty states, logout dialog, header avatar). Pages before sign-in and the 404 page SHALL show the default look. A pose without art for an accessory SHALL show no accessory and no broken image (FR-CHAR-10, FR-CHAR-12, NFR-CHAR-02).

#### Scenario: AC-CHAR-09 look shown on home and live record

- **WHEN** the saved look wears 棒球帽 and the user opens the home page and the live record page
- **THEN** both the front-standing and the side-view mascot wear the cap in the saved color (the side view and the header avatar borrow the standing art, 暫定)

#### Scenario: AC-CHAR-10 pose without art

- **WHEN** the look wears 棒球帽 and the 404 page (falling pose, no cap art) is opened
- **THEN** the falling mascot is shown in the default look without a broken image, and the login page shows the default look

### Requirement: Animation and reduced motion

The mascot animation SHALL only move up and down, and accessories SHALL move with the mascot; with `prefers-reduced-motion` the animation SHALL stop and accessories stay in place (FR-CHAR-11, NFR-COM-07).

#### Scenario: AC-CHAR-11 reduced motion

- **WHEN** the user wears 棒球帽 and 耳罩, the system prefers reduced motion, and the home page opens
- **THEN** the mascot does not animate and the accessories are drawn in the same animated layer at their fixed position

### Requirement: Shop balance and tabs

The shop SHALL show the coin and gem balances at the top (a "+" next to gems opens the gem tab) and two tabs, "購買服飾" (default) and "購買儲值幣" (FR-SHOP-01).

#### Scenario: AC-SHOP-01 balances

- **WHEN** the user has 1,280 coins and 12 gems and opens the shop
- **THEN** 1,280 and 12 are shown and "購買服飾" is selected

### Requirement: Outfit cards and filter

The outfit tab SHALL list accessories and colors as cards with an ownership filter (all, not owned), a category filter (color, face, hat, accessory; none selected means every category) and a "隱藏已擁有" switch; each card is one of purchasable (image, name, price with currency), owned ("已擁有") or locked (faded with a lock, condition and progress). Colors are never purchasable (暫定: docs/specs FR-SHOP-02 lists only all, face, hat, accessory) (FR-SHOP-02, FR-SHOP-03, FR-SHOP-06, NFR-COM-05, NFR-COM-06).

#### Scenario: AC-SHOP-02 filter

- **WHEN** the user picks the "帽子" filter and then picks it again
- **THEN** only hats are shown, then items of every category are shown

#### Scenario: AC-SHOP-02 hide owned

- **WHEN** the user turns on "隱藏已擁有" or picks "未擁有"
- **THEN** no owned item is listed

#### Scenario: AC-SHOP-03 card states

- **WHEN** the user owns 太陽眼鏡 and has not met the 毛帽 condition (winter workouts 2 / 5)
- **THEN** 太陽眼鏡 shows "已擁有", and 毛帽 is faded with a lock and shows "冬季運動 5 次" with its progress

### Requirement: Purchase flow

Tapping a purchasable card SHALL open a confirmation with the item, its price and the balance after purchase; confirming deducts the balance, marks the item owned and shows a small "購買成功" toast (暫定: per the product owner the "立即穿戴" button is not built; docs/specs AC-SHOP-05 differs); the confirm button SHALL be disabled while submitting so a double tap sends one request (FR-SHOP-04, FR-SHOP-05, NFR-COM-08).

#### Scenario: AC-SHOP-04 buy with coins

- **WHEN** the user has 1,280 coins, 棒球帽 costs 300 coins, and the user confirms the purchase
- **THEN** coins become 980, 棒球帽 shows "已擁有", and a "購買成功" toast appears

#### Scenario: AC-SHOP-05 wear right away (not built, 暫定)

- **WHEN** the user just bought 棒球帽
- **THEN** only the toast is shown; wearing it is done in the wardrobe (the "立即穿戴" button is not built, to be confirmed against docs/specs)

#### Scenario: AC-SHOP-06 not enough coins

- **WHEN** the user has 100 coins and taps 圓框眼鏡 (450 coins)
- **THEN** the confirm button is disabled, the coin shortage is explained, and the balance is unchanged

#### Scenario: AC-SHOP-07 not enough gems

- **WHEN** the user has 3 gems and taps 運動頭帶 (5 gems)
- **THEN** the gem shortage is explained with "前往購買儲值幣", which opens the gem tab

#### Scenario: AC-SHOP-08 double tap buys once

- **WHEN** the user has enough coins and taps confirm twice quickly
- **THEN** the balance is deducted once

### Requirement: Gem packs

The gem tab SHALL show four fixed packs of 3, 5, 15 and 30 gems, each with its price and a "購買" button. The purchase flow is a placeholder without a real payment service: it credits the gems and updates the balance (FR-SHOP-07, FR-SHOP-08).

#### Scenario: AC-SHOP-10 four packs

- **WHEN** the user opens the gem tab
- **THEN** packs of 3, 5, 15 and 30 gems are shown, each with a price and "購買"

#### Scenario: AC-SHOP-11 buy gems (placeholder payment)

- **WHEN** the user has 12 gems and buys the 5-gem pack
- **THEN** the gem balance becomes 17
