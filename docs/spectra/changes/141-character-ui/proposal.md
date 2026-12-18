## Why

使用者要能替吉祥物換顏色、穿配件，並在商店取得服飾；造型要套用到登入後所有有吉祥物的畫面（#141，角色系統 epic #138）。

涵蓋規格（PR #149，`docs/specs/07-character/`，**尚未合併到 dev**，本 change 以該 PR 為準）：

- `character.md`：FR-CHAR-01..11、13（前端提示）、AC-CHAR-01..11、NFR-CHAR-01、02，NFR-COM-05、06、07、08、11
- `shop.md`：FR-SHOP-01..08、AC-SHOP-01..08、AC-SHOP-10..12 的畫面與流程，NFR-COM-05、06、08、11
- `README.md`：資料模型（CharacterLook、Accessory、Wallet 等）、14 件初始物品、儲值幣方案

後端相關的 FR-CHAR-09、14、FR-SHOP-09..11、AC-CHAR-12、AC-SHOP-09、13 不在本 change（見 Non-Goals）。

## What Changes

- 首頁大按鈕「我的角色」與漢堡選單「我的角色」「商店」；我的角色頁右上角有「商店」
- 我的角色頁與角色衣櫃：預覽、顏色／面飾／帽子／配件分頁，每類最多一件、可不佩戴，按「儲存」才寫入，離開有未儲存變更時詢問
- 商店頁：餘額列、「購買服飾」（類別篩選、可購買／已擁有／未解鎖三種卡片、購買確認視窗、成功提示與「立即穿戴」）、「購買儲值幣」（3、5、15、30 個方案）
- 吉祥物改成分層 SVG 的 `Mascot`（腳、身體、臉、面飾、帽子、配件），取代各畫面直接使用的吉祥物圖片與 `HomeMascot`、`MascotMotion` 的固定顏色；登入後所有畫面套用造型，登入前顯示預設外觀
- 配件 SVG 素材（14 件，單品圖與正面站姿穿戴圖）；其他姿勢缺圖時不顯示配件（FR-CHAR-10）
- 動畫只做上下移動，配件跟著所屬部位；`prefers-reduced-motion` 時靜止（NFR-COM-07）
- 資料介面 `characterApi`、`shopApi`，目前由本機假資料實作（`api.sample.ts`），介面形狀照規格資料模型，之後換成 `api.http.ts`

## 開發中追加（使用者於開發中要求，皆暫定）

- 運動畫面的側面角色戴配件：借用站姿素材（臉部飾品用單品向量圖、騎車時勳章本體移位）。**與 FR-CHAR-10「不借用別的姿勢的圖」不一致，需團隊確認並更新規格**
- 404 頁固定預設外觀
- 個人偏好設定新增「運動時使用 GPS」開關與「一律不／詢問」（存在本機；規格沒有這個設定）
- 定位流程：已允許定位時略過權限頁；「選擇運動」上一頁回定位畫面；移除定位畫面的開發測試鈕（FR-REC-07、12）
- 計時中確認離開時刪除手機上的紀錄中暫存（FR-REC-20）；移動時間滿 10 秒才顯示配速／速度（FR-REC-08）
- 版面修正：定位畫面窄視窗間距、計時中角色固定在地面、彈窗動畫跳兩次、首頁載入中不顯示假暱稱

## Non-Goals

- 後端資料表與 API（#142）：FR-CHAR-09、14、FR-SHOP-09..11、AC-CHAR-12、AC-SHOP-09、13 由後端驗收。前端只呈現「購買」「儲存」的結果，不計算價格以外的任何伺服器規則
- 真實金流：購買儲值幣只做畫面與流程，用假付款（直接入帳）；付款頁、取消、回呼、「處理中」狀態（AC-SHOP-12、NFR-SHOP-05）待金流服務選定
- 遊戲幣取得方式（FR-SHOP-12）、交易紀錄與退款（FR-SHOP-13）：規格標「待決定」
- 解鎖型物品的實際解鎖判斷（FR-CHAR-13 的 unlockEvaluator 在後端）：前端只顯示條件與進度，假資料內建進度
- 頭像、跌倒、哭臉姿勢的配件圖（Penpot 尚未繪製）：這些姿勢只套用顏色，不顯示配件（側面行進見下方「開發中追加」）
- 修改 `docs/specs/`（規格走 PR #149）

## Capabilities

### New Capabilities

- `character-ui`: 我的角色、衣櫃、商店與分層吉祥物的前端

## Impact

- Affected code: src/features/character/（新）、src/components/（Mascot、HomeMascot、MascotMotion、RunningMascot、AppShell、MenuDrawer、LoadingState）、src/assets/accessories/、src/app/（首頁、NotFoundPage、router、AppLayout）、src/features/record、history、user 中使用吉祥物圖片的畫面、src/styles/index.css、src/locales/zh-TW.ts
- 跨模組：會員（登入後才套用造型）、首頁、運動紀錄（運動中畫面）、紀錄查閱（空狀態）、徽章（皇冠的解鎖條件用徽章數；假資料帶進度）；通知：無

## Open Questions

- **暫定**：衣櫃「儲存」才寫入、離開時詢問（規格已標暫定）
- **暫定**：價格（棒球帽 300 遊戲幣等）、儲值幣價格 30／50／150／300 元、解鎖條件與進度數字皆為假資料
- **暫定**：初始物品中哪些可購買、各用哪種幣：規格只指定「棒球帽、運動頭帶、圓框眼鏡、太陽眼鏡、小芽」為購買型，價格取規格 AC 的數字，其餘假資料自訂並標暫定
- 特殊顏色對應的成就、顏色清單與色碼規格未定：假資料自訂（見 design.md）
- 耳罩在設計稿標示為「耳機」，名稱待統一；程式內用「耳罩」
- 規格 PR #149 未合併：`docs/specs/INDEX.md` 尚無 07 模組，合併後需確認編號未變動
