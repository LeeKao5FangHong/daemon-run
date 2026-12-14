## Context

首頁已連到 `/workout/select`，目前是暫時頁面。手動輸入頁 `/record/new`（record 功能）沒有接收預填值的方式；表單用「開始」與「結束」兩個時間，精確到分鐘，而且只有編輯時才擋未滿 10 分鐘。src/assets/scenery 已有跑步、自行車、健走的早、黃昏、夜晚場景圖，樣式檔只有早晨的天空漸層。需求來自 issue #78；列入 MVP 依賴 #80 的規格 PR。

## Goals / Non-Goals

**Goals:**

- 不需要 GPS 與後端就能使用的選擇運動頁與計時頁。
- 計時畫面與狀態資料可讓 #82 直接加上 GPS 數據。

**Non-Goals:**

- 真正的 GPS 追蹤、即時距離、螢幕常亮、閒置偵測、本機暫存、上傳（#81、#82）；定位與訊號中斷畫面只是示意。
- 保存計時結果、計算熱量與努力值、判斷與發放徽章（後端）。
- 任何 API 或後端變更。

## Decisions

### 元件與路由命名

record 功能新增 `ActivitySelectPage`（`/workout/select`）與 `LiveRecordPage`（`/workout/live/:activityType`），以及 `RecordControls`、`LiveStatsPanel`；後三個名稱照 recording.md 的元件表，讓 #82 沿用。`ActivitySelectPage` 與 Hook `useRecordTimer` 是新名稱，因為元件表沒有。現有共用的 `ActivityTypePicker` 是個人資料表單的單選按鈕，這裡改用三張連結卡片。網址的 `activityType` 不認得時導回選擇頁。替代方案「單一頁面分步驟」不採用：issue 要求各類型有計時頁，且返回行為會消失。

### 計時狀態由時間戳記推算

`useRecordTimer` 只存 `startedAt` 與暫停清單 `{ from, to }`（UTC epoch ms）；經過時間 = 現在 − 開始 − 暫停總和。每秒的 interval 只負責更新畫面。分頁在背景被節流時仍正確，暫停清單的形狀也和 #80 決定的上傳格式相同。不採用累加秒數，因為會漂移。

### 背景時段依瀏覽器時間

純函式把瀏覽器當地時間分成白天（07:00 含～15:30）、黃昏（15:30～19:00）、夜晚（19:00～07:00）。依裝置時間，不是預設標題用的紀錄時區（issue #78 指定）。頁面開著時持續判斷。在早晨漸層旁新增黃昏、夜晚兩個天空漸層。

### 開始前流程與結束流程

Supersedes「選擇類型後立即開始」與下面的「帶入手動輸入頁」。`LiveRecordPage` 以單一步驟狀態管理定位示意、準備、倒數；`LocationGate`、`EndDialogs`、`WorkoutResult`、`GpsNotice`、`PeriodScenery` 各管一塊。選「不使用 GPS」就不顯示訊號中斷。結算頁的獎勵與徽章是寫死的示意資料，關掉獲得動畫時用 `grantBadges` 標記。

### 帶入手動輸入頁（已被取代）

按「完成」以 `replace` 導向 `/record/new`，路由 state 帶 `{ activityType, startedAt, durationSec }`。頁面把預填值傳給表單：開始時間取到分鐘，結束時間 = 開始 + 時長（無條件捨去到整分鐘）。用路由 state 是為了不把值放進網址；`replace` 避免按返回又開始新的計時。預填的紀錄儲存後到 `/history`，取消回 `/workout/select`。沒有 state 時行為不變。表單需要新增一個預填值 prop，這是 issue「表單本身不改」的小例外。

### 建立時的最短時長檢查

建立表單套用和 API 相同的 `MIN_DURATION_SEC`，比照編輯表單顯示「未滿 10 分鐘，無法儲存」並停用送出按鈕。編輯時的訊息不變。

### 離開計時頁前提示

使用瀏覽器內建提示，不做自訂對話框。站內換頁與返回用 React Router 的 `useBlocker` 搭配 `window.confirm`，文字是「離開後這次的計時不會保存，確定要離開嗎？」；重新整理與關閉分頁用 `beforeunload`，這種提示的文字由瀏覽器決定、不能自訂。按「完成」前往手動輸入頁不提示。離開計時頁後移除監聽。替代方案「用 Penpot 41–43 的對話框」不採用：屬 #82，且擋不住重新整理與關分頁。

## Implementation Contract

**行為**

- 定位示意在 `/workout/gps`（`GpsGatePage`）完成後才選運動；計時頁停在準備畫面，按「開始運動」倒數完才計時。
- 暫停時時間停住，顯示「已暫停」與「繼續」；繼續後接續。
- 經過時間固定顯示 HH:MM:SS（照 Penpot 74–76）。
- 只計時時隱藏數據區；GPS 模式顯示距離、配速（跑步、健走）或速度（自行車）、爬升。
- 「結束運動」經提示框後進結算頁。

**介面**

- `useRecordTimer()` 回傳狀態（`recording` 或 `paused`）、經過秒數、`startedAt`、`pause`、`resume`。
- 文字一律放 src/locales/zh-TW.ts。

**失敗情況**

- 網址類型不認得 → 導回選擇頁。
- `/record/new` 的 state 缺漏或格式不對 → 用原本的預設值。
- 離開計時頁 → 先跳瀏覽器提示；取消則留下並繼續計時（暫停中維持暫停），確認則丟棄計時。
- 瀏覽器不觸發 `beforeunload`（例如部分手機瀏覽器關閉分頁時）→ 計時直接丟棄。

**驗收**

- Vitest 與 Testing Library（假時鐘）涵蓋 spec 的情境；AC-REC-02 測試名稱帶編號。
- `npm run lint`、`format:check`、`typecheck`、`build`、`test` 全數通過。
- 瀏覽器實測鍵盤操作、焦點可見、360 px 無水平捲軸、狀態不只靠顏色。

**範圍**：見 proposal.md 的 Impact。不動 supabase 與 docs/specs。

## Risks / Trade-offs

- [重新整理或返回會讓長時間紀錄消失] → 離開前提示。
- [iOS Safari 對 `beforeunload` 支援不完整，手機上重新整理或關分頁可能不提示] → 實作時用實機確認；完整保護要靠 #82 的本機暫存。
- [#80 規格 PR 的編號或用詞不同] → 實作前用 /spectra-ingest 更新本 change。
- [分支疊在未合併的 #85 上] → 開 PR 前整理到最新 `dev`。

## Open Questions

見 proposal.md；第 2、5 項已決定，其餘三項以上面的做法為預設值。
