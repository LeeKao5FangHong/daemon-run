## Context

規格見 `docs/specs/08-sound/sound.md`。現況：

- 「畫面動畫」與「深色模式」已用 `src/lib/motion.ts`、`src/lib/theme.ts` 把偏好存在 `localStorage`，以 `useSyncExternalStore` 讀取。
- 約 58 個元件檔直接寫 `<button>`，不是都用共用的 `Button`。
- 錯誤提示集中在 `FieldError`、`Toast`（`tone="error"`）與 `ErrorState`，另有少數自己寫的 `role="alert"`。欄位錯誤會同時顯示紅字與上方小提示。
- 登入、註冊各頁共用 `AuthBackground` 版面，換頁時版面不會重新掛載。
- 獲得徽章動畫先顯示 2 秒「獲得新徽章！」，之後徽章才出現。

## Goals / Non-Goals

**Goals:**

- 做到規格標為 MVP 的 FR-SND 與 NFR-SND。
- 聲音完全不影響原本的操作：載入失敗、瀏覽器不支援或被擋下時，App 行為和現在一樣。
- 新增按鈕時不必記得另外接音效。

**Non-Goals:**

- 商店的餘額不足與未解鎖錯誤音效：第二階段，隨商店做。
- 登入、註冊與忘記密碼頁的靜音按鈕、避免中斷使用者自己的音樂：規格「已知限制」，團隊決定這一版不處理。
- 使用者自己調整音量、App 內通知音效：規格沒有這些需求。
- 不改動徽章動畫的長度與外觀。

## Decisions

### 聲音程式放在共用層

播放與偏好放 `src/lib/`，`useSoundPrefs`、`useBgm`、`useSfx` 放 `src/hooks/`。聲音跨會員、紀錄、徽章，專案也沒有 `sound` 模組代碼；`components/` 不能引用 `features/`，而 `FieldError` 等共用元件需要播放錯誤音效。`SoundSettings` 只在設定使用，放 `features/user/components/profile/`。

### 開關沿用裝置偏好的既有做法

鍵為 `daemon-run:music` 與 `daemon-run:sfx`，值 `on`／`off`；沒有值時音樂為關、音效為開。無法寫入 `localStorage` 時只在這次生效，和「畫面動畫」相同。登出不清除。

### 音樂與音效共用一個 Web Audio 引擎

全 App 一個 `AudioContext`，音檔以 `fetch` 加 `decodeAudioData` 載入。

- 選它的原因：iOS Safari 不能用程式改 `<audio>` 的音量，1 秒淡出做不到，`GainNode` 可以；已解碼的音效能立即播放，符合 100 毫秒；也只需要解鎖一次自動播放。
- 替代方案：`<audio>` 元素較簡單，但有上述限制；另外裝音訊套件要先取得同意，而且沒有必要。
- 下載用 `lib/apiClient.ts` 新增的 `fetchAsset`，因為慣例規定只有這個檔案可以呼叫 `fetch`。
- `AudioBufferSourceNode` 不能暫停，所以由 `bgmPlayer` 記下播放位置，繼續時從該位置重新開始。
- 測試環境沒有 `AudioContext` 時，所有播放函式直接返回。

### 音檔只在需要時載入

背景音樂開啟且進入有音樂的畫面時，才下載那一首。音效開啟時，App 啟動後先載入按鈕與錯誤音效；徽章音效在進入紀錄中畫面時載入。開關關閉時不載入。載入失敗時不提示，下次需要時再試一次。

### 背景音樂由畫面宣告，播放器決定接續或淡出

`useBgm(track, { isPaused })` 由畫面宣告現在要哪一首；`track` 為 `null` 表示沒有音樂。

- 同一首再次宣告時不動作，所以登入頁到註冊頁會接續。
- 離開時以 1 秒淡出，淡出後位置歸零；淡出途中又宣告同一首，就取消淡出並接續。
- 登入音樂在 `AuthBackground` 依網址判斷：`/login`、`/register` 與 `/forgot-password` 開頭的網址；首頁 `HomePage` 也宣告登入音樂，登入後進首頁會接續。歡迎、入口與 404 沒有音樂。
- 商店音樂由 `ShopPage`、`MyCharacterPage`、`WardrobePage` 宣告，三頁之間接續。
- 音樂的音量固定為 0.35（約小 9 dB），淡出也從這個音量開始（NFR-SND-05）。
- 獲得徽章或配件的動畫顯示時，`BadgeEarnedOverlay` 呼叫 `muteBgm()` 暫停音樂，關閉時接續；同時有多個動畫時，全部關閉才接續。
- 運動音樂在 `LiveRecordPage`：已開始計時、還沒結束時播放，GPS 紀錄與只計時都一樣。倒數中、上傳中與結果畫面沒有音樂。
- 頁面隱藏時暫停，回到前景時接續；原本就因運動暫停而停止的音樂，回來後仍維持暫停。

### 第一次點擊時解鎖聲音

`SoundHost` 在第一次點擊或按鍵時呼叫 `AudioContext.resume()`。被擋下時不顯示錯誤，保留想播的音樂，解鎖後開始播放。iOS 中斷後（例如來電）也用同一個方式恢復。

### 按鈕音效用全域監聽

`SoundHost` 在 `document` 的捕獲階段監聽 `click`，往上找最近的按鈕決定是否播放。

- 播放：可用的 `<button>`，以及標了 `data-sfx="button"` 的連結。
- 不播放：停用中的按鈕、`role="switch"`、`role="tab"`，以及有 `aria-pressed` 的按鈕（專案用它做分頁、篩選與選項）。
- 漢堡選單（`MenuDrawer`）的項目都加上 `data-sfx="button"`（FR-SND-07）。
- 外觀是按鈕的連結（首頁「開始運動」、選擇運動、結果頁的按鈕等）加上 `data-sfx="button"`；文字連結不加。
- 替代方案：在共用 `Button` 播放會漏掉約 58 個檔案裡直接寫的按鈕，之後新增的也容易漏。
- `SoundHost` 是規格「元件」表以外的新名稱：只負責掛上全域監聽，沒有畫面。

### 錯誤音效在短時間內只播一次

`FieldError`、`Toast`（`tone="error"`）、`ErrorState` 與自行撰寫的錯誤提示，在錯誤出現或內容改變時呼叫 `playSfx('error')`。這段邏輯寫成共用的 `useErrorSfx(message)`（規格「元件」表以外的新名稱，避免每個元件各寫一次）。`sfxPlayer` 對錯誤音效設 300 毫秒合併時間：同時出現多個欄位錯誤，或同一個錯誤同時有紅字與小提示，都只播一次。

### 徽章音效接在開場動畫裡

開場固定 2 秒，所以徽章音效在開場第 1.2 秒開始，徽章在音效開始後 0.8 秒出現，不必改動動畫。音效由 `BadgeEarnedOverlay` 播放，每次開啟只播一次，換下一批徽章時不播。同一個動畫也用在「獲得服裝」，也播徽章音效（FR-SND-09）。減少動態時用同樣的時間播放。

## Implementation Contract

**Behavior**

- 第一次使用：沒有背景音樂，按鈕、錯誤與徽章有音效。
- 兩個開關只出現在設定的「個人偏好設定」，切換後立即生效；關閉音效會停止正在播放的音效。
- 所有用聲音表達的結果，畫面上原本的文字或圖示都保留。

**Interface**

| 名稱 | 形式 |
| ---- | ---- |
| `useSoundPrefs()` | 回傳 `{ musicEnabled, sfxEnabled, setMusicEnabled, setSfxEnabled }` |
| `useBgm(track, options)` | `track: 'login' \| 'workout' \| 'shop' \| null`；`options.isPaused?: boolean` |
| `muteBgm()` | 暫停背景音樂，回傳恢復用的函式 |
| `useSfx()` | 回傳 `{ playSfx }`；`playSfx(name)` 的 `name: 'button' \| 'error' \| 'badge'` |
| 音檔網址 | `/sounds/01-login.m4a`、`/sounds/02-workout.m4a`、`/sounds/03-shop.m4a`、`/sounds/button.wav`、`/sounds/error.wav`、`/sounds/badge.wav` |

**Failure modes**

- 音檔 404、解碼失敗、沒有 `AudioContext`、`resume()` 被拒絕：不拋出例外、不顯示提示、不擋住原本的事件處理。
- `localStorage` 無法使用：採預設值，切換只在這次生效。

**Acceptance criteria**

- AC-SND-01..05、07..14 各有至少一個測試，名稱帶 AC 編號。
- 實機確認：iOS Safari 與 Android Chrome 的自動播放解鎖、淡出、切換 App、循環接點與按鈕延遲。

**Scope boundaries**

- 範圍內：兩個開關、兩首音樂、三個音效。
- 範圍外：見 Non-Goals；不改 API、資料庫與 `docs/specs/`。

## Risks / Trade-offs

- [登入、註冊與忘記密碼頁不能關閉音樂，不符合 WCAG 1.4.2] → 規格已列為已知限制；音樂預設開啟後影響所有新使用者，瀏覽器要等點擊畫面才播放。
- [可能中斷使用者自己的音樂] → 規格已列為已知限制；實機測試時記錄結果並回報。
- [m4a 編碼可能在循環接點留下短暫空白] → 實機試聽；聽得出來時以 `loopStart`、`loopEnd` 略過空白。
- [全域監聽可能在不該有聲音的元件播放] → 以測試固定規則，並逐頁走過一次。
- [解碼後的音樂佔記憶體，約 30 秒一首] → 只保留目前這一首。
- [按鈕音效與錯誤音效可能在按下儲存時先後播放] → 兩者用途不同，保留；試聽後再由團隊決定。

## Migration Plan

純前端，沒有資料遷移。PR #180 先合併，再合併這個 change；還沒有音檔時 App 只是沒有聲音。需要復原時，還原這個 PR 即可。

## Open Questions

1. **GPS 訊號中斷的提示算不算錯誤提示？** 規格寫「出現錯誤提示時」播放錯誤音效。訊號可能反覆中斷，運動中會一直響。目前不播放。
2. **可展開的卡片算不算按鈕？** 規格只排除分頁、開關、文字連結與輸入框。目前展開卡片的 `<button>` 有音效；漢堡選單的項目已決定有音效，電腦版導覽列的連結沒有。
3. **AC-SND-10 與現有表單的行為不同。** AC 寫「體重與身高都輸入超出範圍的值並儲存，錯誤音效只播一次」。實際上個人資料表單在離開欄位時就顯示錯誤，有錯誤時「儲存」是停用的，所以兩個錯誤先後出現，會各播一次。同時出現時只播一次已實作並測試；AC 的操作描述建議改成符合表單的寫法，要以獨立的 docs PR 修改。

**已決定**

- 只計時也播放運動音樂（2026-12-19）：兩種模式的畫面幾乎相同，沒有音樂會像是故障。規格已由 PR #183 同步。
- 獲得新服裝也播徽章音效（2026-12-21）：用的是同一個獲得動畫，聲音也一致。
- 試聽後的調整（2026-12-21，#196／PR #197）：背景音樂預設開啟；登入音樂加上忘記密碼與首頁；商店音樂提前到 MVP，在商店、我的角色、衣櫃播放；音樂比音效小約 9 dB；獲得動畫時暫停音樂；漢堡選單項目有按鈕音效。建立紀錄頁維持靜音。
