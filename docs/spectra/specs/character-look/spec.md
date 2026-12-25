# character-look Specification

## Purpose

Store each user's character look and item ownership on the server, so the same look appears on every device and only owned items can be worn. It also lists the item catalog with prices, free-unlock conditions and whether the user owns each item.

## Requirements

### Requirement: Character look is stored on the server and validated against ownership

The system SHALL store each user's look (color plus one optional item per accessory category) on the server, return the same look on every device, and reject a save that contains an item the user does not own or an item in the wrong category (FR-CHAR-05, FR-CHAR-06, FR-CHAR-07, FR-CHAR-09, FR-CHAR-14). A user without a saved look SHALL get the default color with no accessories.

#### Scenario: AC-CHAR-02 new user sees "not wearing" selected in all three categories

- **GIVEN** 新使用者
- **WHEN** 進入衣櫃，查看面飾、帽子、配件三個分頁
- **THEN** 三類第一格都是「不佩戴」且已選取；預覽為預設色、無配件

#### Scenario: AC-CHAR-03 wearing items from two categories at once

- **GIVEN** 已擁有「棒球帽」與「圍巾」
- **WHEN** 帽子類選棒球帽、配件類選圍巾，儲存
- **THEN** 預覽與儲存後的吉祥物同時戴著棒球帽與圍巾

#### Scenario: AC-CHAR-04 choosing another hat replaces the current one

- **GIVEN** 已戴「棒球帽」，也擁有「運動頭帶」
- **WHEN** 帽子類改選運動頭帶，儲存
- **THEN** 棒球帽被取代，只戴運動頭帶

#### Scenario: AC-CHAR-05 removing the face item keeps other categories

- **GIVEN** 已戴「圓框眼鏡」
- **WHEN** 面飾類選「不佩戴」，儲存
- **THEN** 吉祥物不戴面飾，其他類別不變

#### Scenario: AC-CHAR-09 the saved look appears on another device

- **GIVEN** 在裝置 A 儲存戴棒球帽
- **WHEN** 在裝置 B 登入並開啟首頁、運動中畫面
- **THEN** 兩個畫面的吉祥物都戴著棒球帽

#### Scenario: AC-CHAR-12 saving an item the user does not own is rejected

- **GIVEN** 使用者未擁有「皇冠」
- **WHEN** 直接呼叫儲存造型 API，帶入皇冠
- **THEN** 回 403；造型維持原本

---
### Requirement: Catalog lists every color and accessory with the user's ownership

The system SHALL list all active colors and accessories from the coins.md item table with category, acquire type, coin price, free-unlock condition and whether the current user owns each one (FR-CHAR-04, FR-CHAR-08, FR-COIN-10). Unlock progress SHALL be returned as null in this phase. Unowned items SHALL show their price and a way to buy.

#### Scenario: AC-CHAR-08 tapping an unowned basic item shows its price

- **GIVEN** 未擁有「棒球帽」（基本款）
- **WHEN** 在帽子分頁點棒球帽
- **THEN** 不能穿戴；顯示價格與「前往商店」，點擊進入商店
