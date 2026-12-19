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
  ]
status: draft
---

# 07 角色系統

使用者可以替吉祥物換顏色、穿配件，並在商店用遊戲幣與儲值幣取得服飾。換好的造型會顯示在登入後所有有吉祥物的畫面，包含動畫。

**這個模組整個列入第二階段**，MVP 不做。設計稿在 Penpot 的「K 角色系統」（我的角色、商店）與「L 配件庫」（每件配件的單品圖與穿戴圖）。

## 子頁

- [我的角色：顏色、配件、造型套用範圍](character.md)
- [商店：購買服飾、購買儲值幣、遊戲幣與儲值幣](shop.md)

## 名詞

| 名詞       | 說明                                                                                           |
| ---------- | ---------------------------------------------------------------------------------------------- |
| 造型       | 顏色加上三類配件各自的選擇，存在後端，換裝置登入看到一樣的造型                                 |
| 配件類別   | 面飾類（眼鏡等）、帽子類、配件類（小芽、圍巾、耳罩等）；每類最多同時穿戴一件，不同類可同時穿戴 |
| 不佩戴     | 每個類別都有的預設狀態；新使用者三類都是「不佩戴」                                             |
| 取得方式   | 購買（花遊戲幣或儲值幣）或解鎖（達成條件自動取得，不能買）                                     |
| 遊戲幣     | 靠使用行為取得的虛擬幣，只能在 App 內消費；取得方式待定                                        |
| 儲值幣     | 用現金購買的虛擬幣，只能在 App 內消費；固定方案 3、5、15、30 個                                |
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
| updatedAt   | number（epoch ms） |                             |

**CharacterColor**（顏色定義）：id、name、hex、acquire（default / unlock）、unlockRule（JSON，acquire 為 unlock 時用，格式同 [Badge.rule](../06-badge/badge.md)）、sortOrder、status（draft / active / archived）。

**Accessory**（配件定義，新增服飾只要新增資料，不改程式）

| 欄位              | 型別                                | 說明                                                         |
| ----------------- | ----------------------------------- | ------------------------------------------------------------ |
| id                | string（UUID）                      |                                                              |
| name              | string                              |                                                              |
| category          | enum：face / hat / accessory        | 面飾類、帽子類、配件類                                       |
| acquire           | enum：purchase / unlock             | 購買或解鎖                                                   |
| priceCurrency     | enum：coin / gem \| null            | 購買型用；一件物品只用一種幣（暫定）                         |
| price             | number \| null                      | 購買型用                                                     |
| unlockRule        | object（JSON）\| null               | 解鎖型用，例如 { metric: activity_count; threshold: 50 }     |
| thumbUrl          | string                              | 單品圖                                                       |
| artByPose         | object（JSON）                      | 各吉祥物姿勢的穿戴圖網址，鍵為姿勢名稱                       |
| sortOrder         | number                              | 商店與衣櫃的排序                                             |
| status            | enum：draft / active / archived     | archived 不再顯示於商店，已擁有的使用者仍可穿戴              |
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
| reason       | enum：earn / gem_purchase / item_purchase / adjust                                                | 取得、儲值入帳、購買物品、人工調整 |
| refId        | string \| null                                                                                    | 對應的 GemOrder 或 Accessory id   |
| balanceAfter | number                                                                                            | 這筆交易後的餘額，方便對帳        |
| createdAt    | number（epoch ms）                                                                                |                                   |

**GemOrder**（儲值幣訂單）

| 欄位            | 型別                                       | 說明                                       |
| --------------- | ------------------------------------------ | ------------------------------------------ |
| id              | string（UUID）                             |                                            |
| userId          | string                                     |                                            |
| gems            | enum：3 / 5 / 15 / 30                      | 購買的儲值幣數量                           |
| amountTwd       | number                                     | 下單當下的價格（新台幣，暫定見參數）       |
| provider        | string                                     | 金流服務代號；服務待定                     |
| providerOrderId | string \| null                             | 金流服務的訂單編號，用來去除重複回呼       |
| status          | enum：pending / paid / failed / canceled / refunded |                                   |
| createdAt / paidAt | number（epoch ms）                      | paidAt 未付款為 null                       |

資料關聯：User 1→1 CharacterLook、Wallet；User 1→N UserColor、UserAccessory、WalletLedger、GemOrder；Accessory 1→N UserAccessory。

## 參數

| 參數               | 暫定值                                    |
| ------------------ | ----------------------------------------- |
| 配件類別           | 面飾類、帽子類、配件類（每類最多 1 件）   |
| 儲值幣方案         | 3、5、15、30 個                           |
| 儲值幣價格（新台幣） | 30 / 50 / 150 / 300 元（暫定，金流服務確認後定案） |
| 預設顏色           | 目前吉祥物顏色                            |
| 特殊顏色           | 只能靠成就解鎖，不在商店販售              |

## 初始物品（暫定）

來自 Penpot 配件庫。價格與解鎖條件都是設計階段的假設，上線前由團隊定案。

| 類別   | 物品         | 取得方式                           |
| ------ | ------------ | ---------------------------------- |
| 帽子類 | 棒球帽       | 購買                               |
| 帽子類 | 運動頭帶     | 購買                               |
| 帽子類 | 毛帽         | 解鎖：冬季運動 5 次                |
| 帽子類 | 小草帽       | 解鎖：夏季運動 10 次               |
| 帽子類 | 皇冠         | 解鎖：集滿 20 枚徽章               |
| 面飾類 | 圓框眼鏡     | 購買                               |
| 面飾類 | 太陽眼鏡     | 購買                               |
| 面飾類 | 運動眼鏡     | 解鎖：條件待定                     |
| 面飾類 | 愛心眼鏡     | 解鎖：條件待定                     |
| 配件類 | 小芽         | 購買                               |
| 配件類 | 小花         | 解鎖：健走 20 次                   |
| 配件類 | 金牌         | 解鎖：達標 7 次                    |
| 配件類 | 圍巾         | 解鎖：夜間運動 5 次                |
| 配件類 | 耳罩         | 解鎖：累積運動 50 次               |

設計稿裡耳罩標示為「耳機」，名稱待統一。

## MVP 範圍

| MVP | 第二階段                                                                       |
| --- | ------------------------------------------------------------------------------ |
| 無  | 我的角色（顏色、三類配件）、造型套用到所有吉祥物畫面、商店、遊戲幣與儲值幣、金流串接 |

## 待討論

- **遊戲幣怎麼取得**：待定。候選：達成每日運動目標的額外獎勵（見 [FR-PROF-06](../01-member/profile.md)）、完成運動紀錄、獲得徽章。Penpot 舊稿用「活力」與「碎片」兩種數值，要確認是否對應遊戲幣或另有用途。
- **儲值幣的金流服務與技術**：確定會串接，服務與技術待定。第一版是否先用假付款（不收錢、只入帳）驗證流程，也待定。
- **解鎖型物品的條件清單**：目前只有部分條件；「運動眼鏡」「愛心眼鏡」尚無條件；特殊顏色對應哪些成就也待定。
- **退款與法規**：儲值幣是否可退、有無使用期限、是否需要年齡限制或消費紀錄頁，要先確認金流服務與法規後再定。
- **通知**：購買成功、解鎖新配件是否發 App 內通知；暫定不發，解鎖時只在畫面上提示。
- **姿勢範圍**：Penpot 目前只畫了正面站姿的配件；側面行進、頭像、跌倒、哭臉要補圖，補齊前這些畫面不顯示配件（見 FR-CHAR-10）。
- **Penpot 舊稿的等級、經驗值、體力、身體資料**：不在這個模組範圍，是否保留待討論。
