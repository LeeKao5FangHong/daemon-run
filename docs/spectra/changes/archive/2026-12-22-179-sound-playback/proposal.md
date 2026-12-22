## 涵蓋的規格

- `docs/specs/08-sound/sound.md`：FR-SND-01..11；NFR-SND-01..05；AC-SND-01..18（2026-12-21 依 #196／PR #197 調整）
- `docs/specs/01-member/profile.md`：個人偏好設定的「背景音樂」與「音效」開關
- `docs/specs/06-badge/badge.md`：獲得動畫的音效
- `docs/specs/07-character/`：商店、我的角色、衣櫃的商店音樂；獲得新配件的音效
- `docs/specs/shared/nfr-common.md`：NFR-COM-04、05、06、08、09、11
- Issue：#179；規格 #175（PR #176）、#182（PR #183）、#196（PR #197）；音檔 PR #180

## Why

App 目前完全沒有聲音。規格（#175）與音檔都已定案，需要實作播放功能與設定開關，讓登入、運動與獲得徽章更有回饋感。

## What Changes

- 個人偏好設定新增「背景音樂」與「音效」兩個開關，預設都開啟，只記在這台裝置。其他畫面不放音樂按鈕。
- 背景音樂開啟時，登入、註冊、忘記密碼與首頁播放登入音樂，紀錄中畫面播放運動音樂（GPS 紀錄與只計時都有），商店、我的角色與衣櫃播放商店音樂；處理循環、接續、暫停、1 秒淡出、切到背景與瀏覽器擋下自動播放。音樂比音效小約 9 dB；獲得徽章或配件的動畫顯示時暫停音樂。
- 音效開啟時，可用的按鈕與漢堡選單的項目播放按鈕音效，出現錯誤提示播放錯誤音效，獲得徽章或新配件播放徽章音效。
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
    - src/app/home/HomePage.tsx
    - src/components/MenuDrawer.tsx
    - src/features/character/components/ShopPage.tsx
    - src/features/character/components/MyCharacterPage.tsx
    - src/features/character/components/WardrobePage.tsx
    - src/components/FieldError.tsx
    - src/components/Toast.tsx
    - src/components/ErrorState.tsx
    - src/locales/zh-TW.ts
  - Removed: (none)
- 套件：不新增，使用瀏覽器內建的 Web Audio API。
- 後端與 API：不變。
- 跨模組影響：
  - 會員：個人偏好設定新增兩個開關；登入、註冊、忘記密碼與首頁播放登入音樂；商店與角色頁播放商店音樂
  - 運動紀錄：紀錄中畫面播放運動音樂，隨暫停與繼續切換
  - 徽章：獲得動畫加上音效，動畫時間不變
  - 紀錄查閱、紀錄編修：按鈕與錯誤提示有音效，行為不變
  - 通知：App 內通知沒有音效，不需處理
- 相依：音檔在 `public/sounds/`（PR #180，已合併）；商店音樂 `03-shop.m4a` 在這個 PR 加入。規格調整 PR #197 要先合併。
- 規格已同步：只計時也播放運動音樂（#182，PR #183 已合併）。

## Open questions

見 design.md 的 Open Questions。
