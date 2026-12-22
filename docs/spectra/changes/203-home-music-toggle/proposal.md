## 涵蓋的規格

- `docs/specs/08-sound/sound.md`：FR-SND-01、02、05、07、12；AC-SND-19..22（依 #203／PR #204 調整）
- `docs/specs/shared/nfr-common.md`：NFR-COM-05、06、11
- Issue：#203；規格 PR #204

## Why

音樂開關只在設定裡，想臨時關掉要點好幾步。首頁音樂一換頁就淡出，回首頁又從頭播，聽起來斷斷續續。

## What Changes

- 首頁右上角、通知鈴鐺左邊新增音符按鈕，立即開關背景音樂，和個人偏好設定的「背景音樂」是同一個偏好。不影響音效，按下時沒有按鈕音效。
- 登入後，除了計時頁、商店、我的角色與衣櫃，其他頁面都接續播放登入音樂。建立紀錄頁原本是靜音，改為有音樂。
- 個人偏好設定的「背景音樂」說明文字配合新的播放範圍修改。

## Non-Goals

- 首頁以外的頁面放音符按鈕、音效的快速開關。
- 從商店回到其他頁面時接續上次的位置：規格寫從頭播放。
- 登入、註冊與忘記密碼頁的音樂開關：規格「已知限制」。

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `sound-playback`: 新增首頁的音樂按鈕，擴大登入音樂的播放範圍

## Impact

- Affected specs: `sound-playback`
- Affected code:
  - New:
    - src/components/MusicToggleButton.tsx
    - src/components/icons/MusicNoteIcon.tsx
    - src/components/icons/MusicOffIcon.tsx
  - Modified:
    - src/app/AppLayout.tsx
    - src/app/home/HomePage.tsx
    - src/components/AppShell.tsx
    - src/features/user/components/profile/SoundSettings.tsx
    - src/app/showcase/IconShowcase.tsx
    - src/locales/zh-TW.ts
  - Removed: (none)
- 套件、後端與 API：不變。
- 跨模組影響：
  - 會員：設定的背景音樂開關與音符按鈕同步，說明文字更新
  - 運動紀錄：建立紀錄、定位與選擇運動接續登入音樂；計時頁不變
  - 紀錄查閱：運動紀錄、紀錄總覽接續登入音樂
  - 紀錄編修：無
  - 通知、徽章：頁面接續登入音樂；獲得動畫時暫停音樂不變
- 相依：規格 PR #204 要先合併。

## Open questions

(none)
