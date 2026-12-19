## 1. 資料與素材

- [x] 1.1 配件 SVG 素材：15 件單品圖與正面站姿穿戴圖放入 `src/assets/accessories/`，單檔 ≤ 20 KB（NFR-CHAR-02）
- [x] 1.2 型別、`CharacterApi`／`ShopApi`、`api.sample.ts`、Query key、`lookDraft`（同類取代、不佩戴）純函式（AC-CHAR-02..05、AC-SHOP-08）
- [x] 1.3 `useCharacterLook`、`useSaveCharacterLook`、`useWallet`、`useShopItems`、`usePurchaseItem`、`useBuyGems`

## 2. 分層吉祥物

- [x] 2.1 `Mascot`（各姿勢、顏色、配件分層、缺圖不顯示配件）與 `MascotLookContext`；`CharacterLookProvider` 掛在登入後的 `AppLayout`（AC-CHAR-09、10）
- [x] 2.2 動畫：配件跟著 `mascot-bob` 上下移動；`prefers-reduced-motion` 靜止（AC-CHAR-11）
- [x] 2.3 各畫面改用 `Mascot`：首頁、選單、GpsGate、結算、載入（RunningMascot／MascotMotion 顏色）、空狀態、登出、頭像、404；登入前維持預設

## 3. 畫面

- [x] 3.1 首頁大按鈕與漢堡選單入口（AC-CHAR-01）
- [x] 3.2 我的角色頁、衣櫃：顏色與三類分頁、不佩戴、鎖定與取得方式、儲存與離開詢問、儲存失敗（AC-CHAR-02..08）
- [x] 3.3 商店：餘額列、購買服飾（篩選、三種卡片、確認視窗、成功提示；「立即穿戴」依產品決定不做）、購買儲值幣（AC-SHOP-01..08、10、11）
- [x] 3.4 深色模式下角色與配件可辨識；360 px 不破版（NFR-COM-05）

## 4. 驗證

- [x] 4.1 每條上述 AC 至少一個測試，名稱以 AC 編號開頭
- [x] 4.2 NFR-COM 檢查：06 選取狀態不只靠顏色、替代文字；07 減少動態；08 載入與錯誤重試；11 繁體中文文字在 `src/locales/zh-TW.ts`
- [x] 4.3 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm test` 通過

## 5. 開發中追加

- [x] 5.1 運動畫面戴配件（暫定，與 FR-CHAR-10 待確認）、404 固定預設外觀
- [x] 5.2 「運動時使用 GPS」開關與定位流程調整（暫定）
- [x] 5.3 離開計時頁清掉紀錄中暫存、速度顯示門檻
- [x] 5.5 每週運動次數欄位與首頁週進度（暫定）
- [x] 5.6 衣櫃與商店樣式調整、商店篩選與「隱藏已擁有」開關（暫定）
- [x] 5.7 週日起始、週目標下週生效、週獎勵、貨幣改名、每日目標 10–60 分鐘（暫定）
- [x] 5.8 彩虹色、荷包蛋與鹹酥雞圖示（暫定）
- [x] 5.9 「＋10 分鐘」測試鈕補上對應距離，避免配速爆掉
- [x] 5.10 拔掉關閉鈕的 hover 與按鈕、連結的深綠焦點框（搜尋列保留；與 NFR-COM-06 不一致）
- [x] 5.11 歷史列表搜尋欄未送出的文字，離開頁面後清掉
- [ ] 5.4 `/spectra-verify`、手機實機確認定位權限行為

