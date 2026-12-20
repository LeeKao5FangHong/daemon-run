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

`/character`（我的角色）、`/character/wardrobe`（衣櫃，query `?tab=color|face|hat|accessory`）、`/shop`（商店，`?tab=outfit|gem`）。首頁大按鈕與漢堡選單都連 `/character`；選單另有「商店」。

## Risks / Trade-offs

- 假資料的價格與解鎖進度不是規格值（除 AC 用到的）；已在 proposal 標暫定
- 配件座標以 Penpot 卡片反推，需在畫面上目視確認位置

## 後端資料（交給 #142）

前端目前用假資料，按帳號存在該台裝置的 localStorage。要做到換裝置登入後造型一樣，需存在 Supabase，資料模型照 `docs/specs/07-character/README.md`（PR #149）。

| 類別 | 資料 |
| --- | --- |
| 使用者資料 | CharacterLook、UserColor、UserAccessory、Wallet |
| 交易紀錄 | WalletLedger、GemOrder |
| 商品目錄 | CharacterColor、Accessory |

規格沒有、前端需要（暫定）：

- `Accessory.key`（唯一字串）：配件圖檔放在前端，以 key 對應
- `UserColor.seenAt`、`UserAccessory.seenAt`（epoch ms 或 null）：「NEW」與「!」標記，另需一支標記已看過的 API
- 清單回應帶本人的 `isOwned` 與解鎖進度 `progress: { current, target } | null`
- 購買請求帶 `requestId`，重送只處理一次（NFR-SHOP-02）

不存資料庫：「運動時使用 GPS」、深色模式、播放動畫（各裝置自己記）。

實作原則：

- 結構用 `supabase/migrations/` 的 migration 建立並跟著 PR 走，不在 Supabase 後台手動建表；合併進 `dev` 後用 `cloud-update` 流程推到共用開發環境
- 餘額、價格與擁有判定由後端決定；RLS 不讓使用者直接改自己的餘額與擁有清單


### 每週運動次數（暫定，規格已取消此項目）

現行 FR-PROF-06 只有每日分鐘目標（113 已從 API 移除 `weeklyGoalCount`）。前端依使用者要求加回，目前按帳號存該台裝置的 localStorage（`daemon-run:weekly-goal:v1:<userId>`）。要跟著帳號需要：

- 需求：先在 `docs/specs/` 補上（獨立 PR）
- API：`GET`／`PATCH /me/profile` 帶 `weeklyGoalCount: 1–7 | null`，null 表示未設置
- 資料庫：`profiles.weekly_goal_count` 目前是 `not null default 3`，要改成可為 null、預設 null；`weekly_goal_changes.weekly_goal_count` 與寫入它的 trigger 也要能處理 null
- 讀這個欄位的趨勢函式與徽章要決定未設置時怎麼算
- 舊帳號的值多半是預設的 3，分不出是不是自己設的，是否清成 null 需團隊決定
- 首頁本週進度目前用範例紀錄，要改讀本週實際紀錄（含心情）

## 前端實作紀錄

本分支前端的完整內容。標「暫定」的項目規格沒有寫，或和規格不同，由使用者在開發中決定。

### 頁面與入口

- 路由 `/character`、`/character/wardrobe`、`/shop`；電腦版是蓋在首頁上的彈窗（首頁不重新掛載），較窄時是一頁
- 首頁的「我的角色」「商店」入口、漢堡選單項目；首頁招呼語與選單暱稱在資料載入前留空
- 我的角色：目前造型預覽（畫面矮時四張造型卡片排成一列）；角色衣櫃：顏色／面飾／帽子／配件分頁、兩列橫向物品列（畫面矮到第二列露不完整時只排一列）、不佩戴、儲存與離開詢問
- 商店：餘額列、資料夾樣式分頁、服飾搜尋框與篩選（見下方「衣櫃與商店樣式、篩選」）、已擁有排在最後、試穿面板（角色下方顯示試穿物品與取消鈕，試穿中不能儲存）、購買確認視窗與成功提示、儲值幣方案
- 鎖定物品顯示取得方式與解鎖進度
- 新獲得的物品顯示「NEW」與各層入口的「!」：點下一件、不佩戴、再點同一件、切換分類或離開衣櫃時清除

- 手機、平板版「我的角色」「角色衣櫃」寬度跟著畫面；場景的山與地板固定為 390px 手機上的大小，置中，任何寬度都不縮放（鏡頭對著角色）

### 吉祥物與素材

- 分層 `Mascot`（`components/Mascot.tsx`、`mascotLook.ts`），造型由 `CharacterLookProvider` 提供；漸層與裁切 id 每隻各自唯一
- 素材在 `src/assets/accessories/`：`item-`（單品圖）、`wear-`（站姿穿戴圖，`-back` 在身體後）、`motion-`（眼鏡在運動畫面用的向量圖）
- 運動畫面角色戴目前配件，借用站姿素材；騎車時勳章本體移到左下方（暫定，與 FR-CHAR-10 不一致）
- 右上角大頭貼戴目前配件，借用站姿素材換算到頭像座標（暫定，與 FR-CHAR-10 不一致）
- 404 頁固定預設外觀（暫定）
- 獲得服裝時沿用徽章的獲得動畫（由下浮現）

### 資料層

- `api.ts` 定義 `CharacterApi`、`ShopApi`；目前由 `api.sample.ts` 實作，按帳號存 localStorage
- Hooks：`useCharacterLook`、`useSaveCharacterLook`、`useShopItems`／`useColors`、`useWallet`、`usePurchaseItem`、`useBuyGems`、`useNewOutfitSeen`
- 首頁「測試」鈕（暫時，後端完成後移除）：模擬獲得徽章或服裝（含顏色、隨機順序）、清除已擁有物品

### GPS 與運動紀錄（暫定）

- 個人偏好設定「運動時使用 GPS」開關，左側「一律不／詢問」（預設詢問，開關重新打開時回到詢問）；只存本機
- 開關關閉＋詢問：開始運動顯示權限頁；關閉＋一律不：直接只計時。直接進計時頁也不讀定位
- 瀏覽器已允許時略過權限頁；「選擇運動」上一頁回定位畫面
- 被瀏覽器封鎖時，設定頁與定位頁說明瀏覽器設定路徑（以 Chrome 選單名稱撰寫）
- 移除定位畫面的開發測試鈕
- 計時中確認離開時刪除所有「紀錄中」暫存；重新整理或關分頁仍可恢復（NFR-REC-04）
- 移動時間滿 10 秒才顯示配速／速度

### 每週運動次數與首頁週進度（暫定）

- 設定目標新增「每週運動次數」：加減鈕 0–7，0 顯示「未設置」
- 未設置：首頁顯示「本週運動天數」「N 日」與七個圈；有設置：「本週運動進度」「達成／目標次」，達標時左方顯示「已完成」
- 有每日目標時，達成當日目標才算一天（一天最多一次）；沒有每日目標時一律視為未設置，有紀錄的日子就算
- 進度圈置中，間距固定與七個圈相同
- 一週從週日開始（台灣時間）
- 新玩家未設置；第一次設置先跳確認視窗，本週生效；之後的修改下週日起生效，改回原本次數就取消
- 週獎勵：有週目標要達成天數；未設置（含沒設每日目標）本週有任何紀錄即可。一週最多一次，改目標不會再發
- 獎勵是荷包蛋 100（數量暫定）。目前由 `claimWeeklyReward` 假實作發放，首頁資料仍是範例資料；正式版要由後端判斷與發放
- 貨幣顯示名稱：遊戲幣改「荷包蛋」、儲值幣改「鹹酥雞」（程式內仍是 coin、gem）
- 每日運動目標改 10–60 分鐘（FR-PROF-06 寫 5–180）。只改前端輸入；`dailyGoalMinutesSchema` 與資料表限制未改

### 衣櫃與商店樣式、篩選（暫定）

- 衣櫃底色同商店：米白外層、白色分頁內容框；衣櫃與商店服飾的卡片都有陰影
- 資料夾分頁（兩頁共用）：目前分頁實色邊框，其他分頁邊框退淺；內容框上緣水平線為實色，最左、最右分頁未選取時外側角往下彎成圓角
- 商店篩選分兩組：擁有狀態「全部／未擁有」、類別「顏色／面飾／帽子／配件」（類別預設不選，再按一次取消），另有「隱藏已擁有」開關
- 版面：手機為搜尋一行、狀態與最右的開關一行、類別靠左一行；電腦版搜尋欄延伸到開關左側，下一行狀態靠左、類別靠右
- 顏色卡片也列在商店（不能購買，只顯示已擁有或解鎖條件與進度）；與 FR-SHOP-02 的「全部、面飾、帽子、配件」不一致，需團隊確認
- 手機版衣櫃多了米白外層，「只排一列」的高度門檻改為 778px

### 版面修正

- 手機版首頁拿掉整組上移 20px 的位移，「開始運動」回到畫面正中央（原位移來自 #110，需團隊確認）
- 首頁欄寬不跟著內容撐開，本週七個圈在窄畫面縮小，不再把整頁擠出右邊
- 開發環境的「＋10 分鐘」鈕在 GPS 紀錄也出現，同時往前推暫存的開始時間
- 定位畫面矮視窗時訊號強度不壓扁、與取消鈕保留間距
- 計時中角色固定站在地板上
- 彈窗動畫跳兩次（StrictMode 關閉再開啟、首頁重新掛載）

### 尚未完成

- 後端 API 與資料表（#142）、真實付款
- 購買後「立即穿戴」（AC-SHOP-05 目前只顯示成功提示）
- 跌倒、哭臉、頭像姿勢的配件圖
- 定位權限的手機實機確認
