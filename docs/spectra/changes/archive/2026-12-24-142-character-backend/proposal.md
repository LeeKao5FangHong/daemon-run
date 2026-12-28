## 涵蓋的規格

- `docs/specs/07-character/character.md`：FR-CHAR-04..09、14；AC-CHAR-02..05、08、09、12
- `docs/specs/07-character/shop.md`：FR-SHOP-01（只有荷包蛋餘額與購買服飾分頁）、02..04、05（只有荷包蛋不足）、06、09、10；NFR-SHOP-01..03；AC-SHOP-01、02、04、06、08、09
- `docs/specs/07-character/coins.md`：FR-COIN-01..05、07、10、18（上線前的做法）、22、23；NFR-COIN-01、02、04；AC-COIN-01..10、12、37、38、39（39 要等 #188，見 design.md）；道具表（含 PR #189 補上的五花瓣與四種特殊顏色）
- `docs/specs/07-character/README.md`：資料模型 CharacterLook、CharacterColor、Accessory、UserColor、UserAccessory、Wallet、WalletLedger；coins.md 的 CoinGrant
- `docs/specs/shared/nfr-common.md`：NFR-COM-02（只能存取自己的造型、擁有、餘額、流水）、NFR-COM-08（購買與儲存失敗可重試）

整個角色系統在規格中是第二階段。組長 2026-12-21 同意 demo 前先做第一階段（本 change），其餘留到之後的 change。

## Why

角色系統的前端（#141、PR #158）已完成，但 `src/features/character/api.ts` 接的是範例資料：造型、擁有的物品與餘額存在各裝置的 localStorage，手機與電腦不同步（違反 FR-CHAR-09），荷包蛋也不是真的。#142 要把這些存到後端。

## What Changes

- **資料庫**：新 migration 建立物品目錄（`character_colors`、`accessories`，種入規格道具表的 15 件配件與 6 種顏色）、擁有（`user_colors`、`user_accessories`）、造型（`character_looks`）、餘額與流水（`wallets`、`wallet_ledger`）、荷包蛋發放紀錄（`coin_grants`），以及購買、發放、儲存造型的資料庫函式（單一交易）。
- **API**：
  - `GET /character/look`、`PUT /character/look`（驗證擁有，FR-CHAR-14）
  - `GET /character/colors`、`GET /character/accessories`（含擁有狀態、價格、免費獲得的條件）
  - `GET /wallet`
  - `POST /shop/purchases`（荷包蛋購買配件或顏色，冪等）
- **運動獎勵**：新增紀錄（手動、GPX 匯入、GPS）計算完成後判斷運動獎勵與目標獎勵（FR-COIN-01..05），新增紀錄 API 的回應加上這筆獲得的荷包蛋。
- **前端**：
  - 新增 `api.http.ts`，造型、物品、餘額、購買改接後端。
  - 型別與名稱照規格：目標款也能用荷包蛋購買、所有道具只用荷包蛋標價；道具名稱維持介面現有的名稱（規格已在 #189 改成同一套）。
  - 結果畫面顯示這筆紀錄獲得的荷包蛋與原因（FR-COIN-07）。
  - 照 FR-COIN-18 的「儲值與兌換上線前」做法：餘額不足只顯示差額，先拿掉兌換與儲值入口、購買鹹酥雞分頁。
  - 拿掉開發用的「送服裝」測試鈕與範例資料的實作（範例資料留給測試）。

## Non-Goals

- **目標款自動獲得**（FR-CHAR-13、FR-COIN-12..15、17、21）：達成條件自動發放是下一個 change。第一階段目標款顯示條件，購買視窗顯示目前進度（FR-COIN-11、16 的計算方式），但不會自動獲得；照 FR-COIN-10 可以直接用荷包蛋購買。
- **鹹酥雞**（FR-COIN-09、FR-SHOP-07、08、11、NFR-SHOP-04、05）：金流服務未定；規格也寫明儲值與兌換在第二階段最後才做。
- **荷包蛋明細頁**（FR-COIN-08）、**每日目標設定畫面的荷包蛋說明**（FR-COIN-06）：之後的 change。
- **刪除帳號時的鹹酥雞警告**（FR-COIN-19）：沒有鹹酥雞就不會觸發；幣與道具隨帳號刪除（外鍵 cascade）。
- **首頁的每週達標獎勵**：只存在前端範例資料、規格沒有，是暫時的示範功能（使用者 2026-12-21 決定不動）；它仍呼叫範例實作，不影響後端餘額。
- **配件穿戴圖由後端提供**（Accessory.thumbUrl、artByPose）：圖檔目前在前端，用物品 id 對應，這次不搬。

## Capabilities

### New Capabilities

- `character-look`: 造型的讀取與儲存、物品目錄與擁有狀態
- `character-wallet`: 荷包蛋餘額、流水、購買與運動獎勵

### Modified Capabilities

無。

## Impact

跨模組影響：

- **運動紀錄**：`saveNewActivity` 在徽章判斷後呼叫荷包蛋發放；新增紀錄的回應多一個 `coins` 欄位（向後相容）。結果畫面（`WorkoutResult`）多顯示獲得的荷包蛋。
- **會員**：目標獎勵要用「當天生效中的每日目標」（FR-COIN-23）。這個規則由 #188（`daily_goal_changes`）提供；#188 合併前先用個人資料的每日目標，合併後改用它（見 design.md）。
- **紀錄編修**：編輯、隱藏、刪除、還原不補發也不收回（FR-COIN-05），不需要改動，只要確認沒有呼叫發放。
- **紀錄查閱、通知、徽章**：無。
- **既有資料**：各裝置 localStorage 裡的範例造型與餘額不搬到後端，所有人從預設造型與 0 個荷包蛋開始；功能上線前的紀錄不補發（FR-COIN-22）。

## Decisions made

- **顏色在衣櫃購買**（使用者 2026-12-21 決定）：特殊顏色可以用荷包蛋購買（FR-CHAR-04、FR-COIN-10），商店的類別沒有顏色（FR-SHOP-02），所以在衣櫃的顏色分頁點未擁有的顏色時，顯示條件、價格與「購買」。
- **道具名稱照介面**（使用者 2026-12-21 決定）：規格在 #189 改成介面的名稱（太陽帽、墨鏡、小草、四花瓣、勳章）。

## Open questions

1. **物品 id**：規格寫 Accessory.id 是 UUID，但配件圖在前端用 id（`cap`、`beanie`…）對應。第一階段用這些文字 id 當主鍵，避免前端要另外維護對照表。
2. **購買的冪等識別碼**：NFR-SHOP-02 要求同一請求識別碼重送只處理一次，但 WalletLedger 沒有存識別碼的欄位。設計上在流水加 `request_id`（唯一）。
