## Why

`/` 目前是暫時頁面，使用者看不到今天與本週的進度（#68）。涵蓋規格：FR-AUTH-13（建立角色後進入首頁）、FR-PROF-06（每週目標次數）、NFR-COM-05、08、10、11。首頁本身沒有 FR／AC 編號，需求以 #68 為準。

## What Changes

- 首頁取代 `/` 的暫時頁面：問候語、吉祥物、每日目標、本週運動進度、三個按鈕
- 每日目標三選一（距離、卡路里、分鐘）；達成每日目標的天數即本週次數
- 達成日顯示打勾，有心情時顯示心情
- 使用範例資料

## Non-Goals

- 後端串接、目標設定畫面、運動心情日曆畫面、紀錄總覽頁面、徽章頁（先用暫時頁面）
- GPS 即時紀錄、我的角色、深色模式、「加到主畫面」彈窗

## Capabilities

### New Capabilities

- `home-page`: 首頁的今日與本週進度及功能入口

## Impact

- Affected code: src/app/home/, src/app/router.tsx, src/app/AppLayout.tsx, src/locales/zh-TW.ts
- 跨模組：會員（每日目標是新欄位）、運動紀錄（加總與心情）、紀錄查閱與徽章（「達成一週」的算法與現有規格不同）

## Open Questions

- 「達成每日目標才算一次」與 FR-PROF-06／FR-TRD-06 現行算法不同，需另開 docs issue 更新規格
