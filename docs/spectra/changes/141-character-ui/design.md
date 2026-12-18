## Context

吉祥物目前散在各處：`HomeMascot`（mascot-home.svg 內嵌，有 CSS 動畫）、`MascotMotion`（motionPose.ts 以程式畫側面走跑騎）、`mascot-char/cry/fall/avatar` 以 `<img>` 或 `?raw` 使用。登入前頁面（歡迎、註冊）也用其中幾個。

## Goals / Non-Goals

**Goals:**

- 一個共用的 `Mascot`，依「姿勢 + 造型」產生分層 SVG；所有登入後畫面使用它
- 造型來源單一（`useCharacterLook`），儲存後立即同步到所有畫面（NFR-CHAR-01）

**Non-Goals:**

- 後端、金流、其他姿勢的配件圖（見 proposal）

## Decisions

### 資料夾與名稱

模組 07 對應 `src/features/character/`（命名慣例的模組表尚無 07，沿用規格資料夾代碼 `character`）。元件、Hook、API 名稱照規格元件表：MyCharacterPage、WardrobePage、WardrobeTabs、AccessoryGrid／AccessoryCard、ColorSwatchList、HomeCharacterButton、Mascot、useCharacterLook；ShopPage、WalletBar、ShopOutfitTab、ShopItemCard、PurchaseConfirmModal、ShopGemTab、GemPackCard、useWallet、useShopItems。規格沒有的新名稱：`useSaveCharacterLook`、`usePurchaseItem`、`useBuyGems`（Query mutation，名稱依 Hook 慣例）、`WardrobeLeaveDialog`、購買成功只跳「購買成功」小提示（沿用 toastStore；暫定，不做「立即穿戴」）、`CharacterApi`／`ShopApi`（介面）。

### Mascot 放共用層，造型走 Context

`components/` 不能引用 `features/`，但所有畫面都要用 `Mascot`。所以 `Mascot` 放在 `src/components/`，只吃 props 與一個 `MascotLookContext`（也在 `components/`）：Context 的值是「已解析的造型」`{ colorHex, parts: { face?, hat?, accessory? } }`，每個 part 是各姿勢的 SVG 片段。`features/character` 的 `CharacterLookProvider`（掛在登入後的 `AppLayout`）用 `useCharacterLook` 加配件目錄解析出這個值。沒有 Provider 的地方（登入前）取預設值：預設色、無配件，符合 FR-CHAR-10。

### 配件圖與姿勢

配件 SVG 存 `src/assets/accessories/`（`wear-<key>.svg` 為正面站姿穿戴圖，`wear-<key>-back.svg` 為身體後方的部分，`item-<key>.svg` 為單品圖），座標系與 Penpot 配件庫的穿戴圖卡片相同（117×168），放進吉祥物時平移 (-8, -34)。以 `?raw` 讀入，只取內層。`Accessory.artByPose` 在前端是 `{ stand: { front, back? } }`；其他姿勢沒有鍵，`Mascot` 該姿勢就不畫配件，也不改用別的姿勢的圖（FR-CHAR-10）。之後換成後端網址時，只換 `artByPose` 的來源。

### 顏色

預設色是目前的吉祥物色 `#D4F4B0`。身體與腳同色，側面姿勢的「遠側腿」用同色相較深的一個色階（原本 #D4F4B0／#BFE39A 的關係，以 HSL 明度 -7% 計算）。SVG 素材中的 `#D4F4B0` 以字串取代為所選顏色。

### 動畫

原本的動畫只有上下起伏（`mascot-heave`）加眨眼。身體以外的圖層（臉、面飾、帽子、配件）一起放進同一個 `<g class="mascot-bob">`，由它做上下移動，所以配件不會脫離角色；腳不動。`prefers-reduced-motion` 時整組停止（既有 CSS 規則擴充）。側面姿勢原本不穿配件；後來依使用者要求借用站姿素材（見 proposal「開發中追加」），上面「其他姿勢沒有鍵就不畫」對側面行進不再適用。

### 資料介面與假資料

`api.ts` 定義 `CharacterApi`（getLook、saveLook、getColors、getAccessories）與 `ShopApi`（getWallet、purchaseItem、buyGems），型別照規格資料模型。目前實作 `api.sample.ts`：模組內變數 + `localStorage` 保存（重新整理仍在），初始錢包與擁有清單方便展示 AC（遊戲幣 1,280、儲值幣 12；已擁有棒球帽以外的幾件）。`purchaseItem` 用 `requestId` 防重複送出（規格 NFR-SHOP-02 的前端對應），假實作自己驗證餘額與擁有並丟出與後端相同形狀的錯誤。

### 造型狀態與同步

`useCharacterLook` 是 Query（key 在 `queryKeys.ts`）。`useSaveCharacterLook` 成功後直接 `setQueryData`，所以下一個畫面立即顯示（NFR-CHAR-01）；後端接上後同步行為相同。衣櫃的草稿只存在 `WardrobePage` 的 `useState`，由 `lookDraft` 純函式處理「同類換穿取代舊的」「不佩戴」。

### 入口與路由

`/character`（我的角色）、`/character/wardrobe`（衣櫃，query `?tab=color|face|hat|accessory`，「立即穿戴」帶 `?equip=<id>`）、`/shop`（商店，`?tab=outfit|gem`）。首頁大按鈕與漢堡選單都連 `/character`；選單另有「商店」。

## Risks / Trade-offs

- 假資料的價格與解鎖進度不是規格值（除 AC 用到的）；已在 proposal 標暫定
- 配件座標以 Penpot 卡片反推，需在畫面上目視確認位置
