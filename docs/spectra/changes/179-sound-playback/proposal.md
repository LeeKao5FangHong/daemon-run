## 涵蓋的規格

- `docs/specs/08-sound/sound.md`：FR-SND-01、02、03、05、06、07、08、09、10；NFR-SND-01..04；AC-SND-01..05、07..14
- `docs/specs/01-member/profile.md`：個人偏好設定的「背景音樂」與「音效」開關
- `docs/specs/06-badge/badge.md`：獲得動畫的音效
- `docs/specs/shared/nfr-common.md`：NFR-COM-04、05、06、08、09、11
- Issue：#179；規格 #175（PR #176，已合併）；音檔 PR #180（尚未合併）

## Why

App 目前完全沒有聲音。規格（#175）與音檔都已定案，需要實作播放功能與設定開關，讓登入、運動與獲得徽章更有回饋感。

## What Changes

- 個人偏好設定新增「背景音樂」（預設關閉）與「音效」（預設開啟）兩個開關，只記在這台裝置。登入、註冊、運動中等其他畫面不放音樂按鈕。
- 背景音樂開啟時，登入頁與註冊流程播放登入音樂，紀錄中畫面播放運動音樂（GPS 紀錄與只計時都有）；處理循環、接續、暫停、1 秒淡出、切到背景與瀏覽器擋下自動播放。
- 音效開啟時，可用的按鈕播放按鈕音效，出現錯誤提示播放錯誤音效，獲得徽章播放徽章音效。
- 音檔載入或播放失敗時不提示，也不影響操作。

## Capabilities

### New Capabilities

- `sound-playback`: 背景音樂與音效的開關、播放時機、暫停與淡出、自動播放限制與失敗處理

### Modified Capabilities

(none)

## Impact

- Affected specs: 新增 `sound-playback`
- Affected code:
  - New:
    - src/lib/soundPrefs.ts
    - src/lib/audioEngine.ts
    - src/lib/bgmPlayer.ts
    - src/lib/sfxPlayer.ts
    - src/hooks/useSoundPrefs.ts
    - src/hooks/useBgm.ts
    - src/hooks/useSfx.ts
    - src/app/SoundHost.tsx
    - src/features/user/components/profile/SoundSettings.tsx
  - Modified:
    - src/app/App.tsx
    - src/app/AuthBackground.tsx
    - src/features/user/components/profile/PersonalSettings.tsx
    - src/features/record/components/LiveRecordPage.tsx
    - src/features/badge/components/BadgeEarnedOverlay.tsx
    - src/components/FieldError.tsx
    - src/components/Toast.tsx
    - src/components/ErrorState.tsx
    - src/locales/zh-TW.ts
    - src/app/home/HomeTestButton.tsx（測試鈕的「獲得服裝」不是徽章，不播徽章音效）
  - Removed: (none)
- 套件：不新增，使用瀏覽器內建的 Web Audio API。
- 後端與 API：不變。
- 跨模組影響：
  - 會員：個人偏好設定新增兩個開關；登入頁與註冊流程播放登入音樂
  - 運動紀錄：紀錄中畫面播放運動音樂，隨暫停與繼續切換
  - 徽章：獲得動畫加上音效，動畫時間不變
  - 紀錄查閱、紀錄編修：按鈕與錯誤提示有音效，行為不變
  - 通知：App 內通知沒有音效，不需處理
- 相依：音檔在 `public/sounds/`（PR #180，已合併）。
- 規格已同步：只計時也播放運動音樂（#182，PR #183 已合併）。

## Open questions

見 design.md 的 Open Questions。
