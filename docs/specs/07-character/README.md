---
id: character
title: 07 角色系統（模組概述、資料模型、參數）
module: character
covers:
  [
    CharacterLook,
    CharacterColor,
    Accessory,
    UserColor,
    UserAccessory,
    Wallet,
    WalletLedger,
    GemOrder,
  ]
depends_on:
  [
    ../01-member/README.md,
    ../06-badge/badge.md,
    ../shared/data-conventions.md,
    coins.md,
  ]
status: draft
---

# 07 角色系統

使用者可以替吉祥物換顏色、穿配件，並在商店用荷包蛋取得服飾；荷包蛋靠運動獲得，也可以用現金購買鹹酥雞再兌換。換好的造型會顯示在登入後所有有吉祥物的畫面，包含動畫。

**這個模組整個列入第二階段**，MVP 不做。設計稿在 Penpot 的「K 角色系統」（我的角色、商店）與「L 配件庫」（每件配件的單品圖與穿戴圖）。

## 子頁

- [我的角色：顏色、配件、造型套用範圍](character.md)
- [商店：購買服飾、購買鹹酥雞、兩種幣的交易規則](shop.md)
- [荷包蛋與道具取得：取得規則、兌換、每件道具的取得方式與價格](coins.md)

## 名詞

| 名詞       | 說明                                                                                           |
| ---------- | ---------------------------------------------------------------------------------------------- |
| 造型       | 顏色加上四類配件各自的選擇，存在後端，換裝置登入看到一樣的造型                                 |
| 配件類別   | 面飾類（眼鏡等）、帽子類（棒球帽、小草、四花瓣等）、配件類（勳章、圍巾、耳罩等）、襪子類（條紋襪等）；每類最多同時穿戴一件，不同類可同時穿戴 |
| 不佩戴     | 每個類別都有的預設狀態；新使用者四類都是「不佩戴」                                             |
| 道具類型   | 基本款（只能用荷包蛋購買）、目標款（達成條件免費獲得，也可以用荷包蛋購買）或活動款（只在活動期間能購買或依活動條件免費獲得），見 [coins.md](coins.md) |
| 荷包蛋     | 運動獲得的虛擬幣（程式名稱 coin），用來購買道具；取得規則見 [coins.md](coins.md)               |
| 鹹酥雞     | 用現金購買的虛擬幣（程式名稱 gem），只能兌換成荷包蛋；固定方案 30、50、100、150、300 個        |
| 吉祥物姿勢 | 同一隻吉祥物在不同畫面的樣子：正面站姿、側面行進、頭像、跌倒、哭臉；配件要為每個姿勢各備一份圖 |

## 資料模型

**CharacterLook**（使用者目前造型，一人一筆）

| 欄位        | 型別           | 說明                            |
| ----------- | -------------- | ------------------------------- |
| userId      | string（UUID） | 主鍵                            |
| colorId     | string         | 目前顏色，新使用者為預設色      |
| faceId      | string \| null | 面飾類；null 為不佩戴           |
| hatId       | string \| null | 帽子類；null 為不佩戴           |
| accessoryId | string \| null | 配件類；null 為不佩戴           |
| sockId      | string \| null | 襪子類；null 為不佩戴           |
| updatedAt   | number（epoch ms） |                             |

**CharacterColor**（顏色定義）：id、name、hex、acquire（default / goal，預設色或目標款）、price（number | null，目標款的荷包蛋價格）、unlockRule（JSON，acquire 為 goal 時用，格式同 [Badge.rule](../06-badge/badge.md)）、sortOrder、status（draft / active / archived）。

**Accessory**（配件定義，新增服飾只要新增資料，不改程式）

| 欄位              | 型別                                | 說明                                                         |
| ----------------- | ----------------------------------- | ------------------------------------------------------------ |
| id                | string（UUID）                      |                                                              |
| name              | string                              |                                                              |
| category          | enum：face / hat / accessory / sock | 面飾類、帽子類、配件類、襪子類                               |
| acquire           | enum：basic / goal / event          | 基本款、目標款或活動款                                       |
| price             | number                              | 荷包蛋價格；三種類型都有                                     |
| unlockRule        | object（JSON）\| null               | 目標款與活動款用，例如 { metric: activity_count; threshold: 50 }；活動款沒有免費條件時為 null |
| eventStart        | string（YYYY-MM-DD）\| null         | 活動款的活動第一天（含），依使用者時區；其他類型為 null       |
| eventEnd          | string（YYYY-MM-DD）\| null         | 活動款的活動最後一天（含），依使用者時區；其他類型為 null     |
| thumbUrl          | string                              | 單品圖                                                       |
| artByPose         | object（JSON）                      | 各吉祥物姿勢的穿戴圖網址，鍵為姿勢名稱                       |
| sortOrder         | number                              | 商店與衣櫃的排序                                             |
| status            | enum：draft / active / archived     | archived 不再顯示於商店，已擁有的使用者仍可穿戴；活動款不在活動期間時，未擁有的人看不到（見 coins.md） |
| createdAt / updatedAt | number（epoch ms）              |                                                              |

**UserColor**（已擁有的顏色）、**UserAccessory**（已擁有的配件）：userId + colorId／accessoryId 為複合主鍵；acquiredAt、source（default / purchase / unlock）。擁有後永久有效，不提供退貨。

**Wallet**（餘額，一人一筆）：userId、coinBalance、gemBalance（皆為不可為負的整數）、updatedAt。

**WalletLedger**（餘額流水，只新增不修改）

| 欄位         | 型別                                                                                              | 說明                              |
| ------------ | ------------------------------------------------------------------------------------------------- | --------------------------------- |
| id           | string（UUID）                                                                                    |                                   |
| userId       | string                                                                                            |                                   |
| currency     | enum：coin / gem                                                                                  |                                   |
| delta        | number                                                                                            | 增加為正、扣除為負                |
| reason       | enum：earn / gem_purchase / item_purchase / exchange / adjust                                     | 運動獲得、儲值入帳、購買物品、鹹酥雞兌換、人工調整 |
| refId        | string \| null                                                                                    | 對應的 CoinGrant、GemOrder、Accessory／CharacterColor id 或兌換編號 |
| balanceAfter | number                                                                                            | 這筆交易後的餘額，方便對帳        |
| createdAt    | number（epoch ms）                                                                                |                                   |

**GemOrder**（鹹酥雞訂單）

| 欄位            | 型別                                       | 說明                                       |
| --------------- | ------------------------------------------ | ------------------------------------------ |
| id              | string（UUID）                             |                                            |
| userId          | string                                     |                                            |
| gems            | enum：30 / 50 / 100 / 150 / 300            | 購買的鹹酥雞數量                           |
| amountTwd       | number                                     | 下單當下的價格（新台幣，1 元 = 1 個）      |
| provider        | string                                     | 金流服務代號，固定 `ecpay`（綠界）         |
| providerOrderId | string \| null                             | 送給綠界的訂單編號（20 碼內英數、不重複，與訂單 id 對應） |
| providerTradeNo | string \| null                             | 綠界的交易編號，付款通知帶回，用來去除重複回呼 |
| status          | enum：pending / paid / failed / canceled / refunded |                                   |
| paymentType     | string \| null                             | 綠界回報的付款方式（信用卡、ATM、超商代碼、超商條碼），未付款或未取號時為 null |
| paymentInfo     | object \| null                             | ATM 與超商取號後的繳費資訊（帳號或代碼、條碼）；信用卡為 null |
| expiresAt       | number（epoch ms）\| null                  | 非即時付款的繳費期限；逾期未繳改為 canceled |
| createdAt / paidAt | number（epoch ms）                      | paidAt 未付款為 null                       |

資料關聯：User 1→1 CharacterLook、Wallet；User 1→N UserColor、UserAccessory、WalletLedger、GemOrder；Accessory 1→N UserAccessory。

## 參數

| 參數               | 暫定值                                    |
| ------------------ | ----------------------------------------- |
| 配件類別           | 面飾類、帽子類、配件類、襪子類（每類最多 1 件） |
| 鹹酥雞方案         | 30、50、100、150、300 個                  |
| 鹹酥雞價格（新台幣） | 1 元 = 1 個                             |
| 預設顏色           | 目前吉祥物顏色                            |
| 特殊顏色           | 目標款：達成條件免費獲得，或用荷包蛋購買  |
| 道具價格與條件     | 見 [coins.md](coins.md)                   |

## 初始物品（暫定）

來自 Penpot 配件庫。每件道具的類型、免費獲得的條件與價格見 [coins.md 的道具表](coins.md)；這是目前的規則，上線後可依購買狀況調整（見 coins.md「調整價格」「調整條件」）。

設計稿裡耳罩標示為「耳機」，名稱待統一。

## MVP 範圍

| MVP | 第二階段                                                                       |
| --- | ------------------------------------------------------------------------------ |
| 無  | 我的角色（顏色、四類配件）、造型套用到所有吉祥物畫面、商店、荷包蛋與鹹酥雞、金流串接 |

## 待討論

- **Penpot 舊稿的「活力」與「碎片」**：荷包蛋的取得規則已定（見 [coins.md](coins.md)），這兩種數值是否保留待確認。
- **鹹酥雞的金流**：已決定串接綠界（見 [shop.md](shop.md)）。待向綠界確認：金額上下限（最低方案 30 元是否可行）、手續費與撥款週期、正式商店與信用卡開通流程、電子發票、退款後已兌換鹹酥雞的沖帳。非即時付款的繳費期限（ATM 3 天、超商代碼 7 天、超商條碼 3 天）為暫定，綠界預設分別為 3 天與 7 天；第一版是否先用假付款（不收錢、只入帳）驗證流程，也待定。
- **退款與法規**：見 [coins.md 待討論](coins.md)。
- **通知**：購買成功是否發 App 內通知，暫定不發；達成條件獲得道具已決定不發，只在結果畫面提示（見 [coins.md](coins.md)）。
- **姿勢範圍**：Penpot 目前只畫了正面站姿的配件；側面行進、頭像、跌倒、哭臉要補圖，補齊前這些畫面不顯示配件（見 FR-CHAR-10）。
- **Penpot 舊稿的等級、經驗值、體力、身體資料**：不在這個模組範圍，是否保留待討論。
