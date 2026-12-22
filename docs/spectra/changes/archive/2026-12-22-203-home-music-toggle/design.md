## Context

規格見 `docs/specs/08-sound/sound.md`。現況：

- `bgmPlayer` 在同一首音樂再次宣告時不動作，宣告改變時才淡出或切換；同一次畫面更新裡的多次宣告只處理最後的結果。
- 登入音樂由 `AuthBackground`（登入前）與 `HomePage` 宣告；登入後的其他頁面沒有宣告，所以一離開首頁就淡出。
- 登入後的頁面都在 `AppLayout` 底下，換頁時 `AppLayout` 不會重新掛載。
- 電腦版的商店、我的角色與衣櫃是疊在首頁上的視窗，`HomePage` 不會卸載。

## Goals / Non-Goals

**Goals:**

- 換頁時音樂不中斷，新增頁面時不必另外接音樂。
- 音符按鈕與設定的開關永遠一致。

**Non-Goals:**

- 記住每首音樂的播放位置。
- 改動 `bgmPlayer` 的淡出與暫停。

## Decisions

### 登入後的音樂由 AppLayout 宣告

`AppLayout` 依網址宣告登入音樂，`HomePage` 不再宣告。`/shop`、`/character`、`/workout/live` 開頭的網址除外，這些頁面照舊自己宣告商店音樂或運動音樂。沒有登入的使用者不宣告，避免導向歡迎頁前載入音樂。

- 選它的原因：版面不會因換頁重新掛載，音樂自然接續；也修正電腦版關掉商店視窗後，首頁沒有卸載、不會重新宣告登入音樂的情況。
- 替代方案：每個頁面各自宣告 `useBgm('login')`，新增頁面時容易漏掉。

### 音符按鈕使用既有的音樂偏好

`MusicToggleButton`（名稱依規格的元件表）放 `src/components/`，以 `useSoundPrefs` 讀寫，因此和 `SoundSettings` 同步，也沿用切換後立即生效的行為。`AppShell` 在首頁版面（`isBare`）的通知鈕左邊顯示它。

按鈕以 `aria-pressed` 表示開關狀態，名稱固定為「背景音樂」。`SoundHost` 原本就排除有 `aria-pressed` 的按鈕，所以不會播放按鈕音效。

## Risks / Trade-offs

- 首頁以外的頁面有音樂但沒有音符按鈕，要回首頁或到設定才能關閉：規格的決定，已列在規格 PR 請組員確認。
- 電腦版的商店視窗開著時，後方首頁的音符按鈕仍在，但被視窗擋住無法操作：和鈴鐺、選單鈕相同。

## Open Questions

(none)
