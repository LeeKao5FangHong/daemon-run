## Why

好友系統（issue #220）：使用者可以用邀請碼加好友，看到好友的角色、上線狀態、徽章持有數與累積運動日，替好友取備註，提醒好友去運動，並能移除好友與管理黑名單；自己也能編輯別人看到的個人狀態。規格在 `docs/specs/09-friend/friend.md`（PR #223，等待審查）。

後端的角色造型、徽章統計與好友資料表都還沒有（角色系統的後端是 #142，角色模組目前用範例資料，存在這台裝置的 localStorage）。所以這次沿用角色模組的做法：**先做前端與範例資料層**，把畫面、互動與規則做完並測好，後端完成後只要把 `api.sample.ts` 換成真正的 API。

## What Changes

- 新增 `src/features/friend/`：型別、`FriendApi` 介面、範例實作（`api.sample.ts`，資料存在這台裝置）、查詢 Hook
- 好友頁 `/friends`：沿用角色衣櫃版型（上方預覽好友的吉祥物，下方卡片顯示展示項目），可切換好友；每位好友有催運動、編輯備註、更多（移除好友、加入黑名單）
- 加好友頁 `/friends/add`：產生邀請碼（30 分鐘有效、一次性）、輸入邀請碼、分享按鈕（系統分享，不支援時複製）
- 黑名單頁 `/friends/blocked`：列出並可移出
- 個人狀態：設定頁新增「我的個人狀態」區塊，可編輯展示運動類型（健走、跑步、自行車）、各項目顯示開關、拖曳排序（含上移下移按鈕）
- 催運動的提示小窗（高 50px、寬 200px、左頭像右文字右上 X、可滑掉、5 秒自動收起），由全站載入的 `NudgeToastHost` 顯示
- 漢堡選單新增「好友」入口
- 共用型別放在 `src/types/api/friends.ts`（zod），日後後端直接使用

## Non-Goals

- 不做後端：好友資料表、API、列級權限、邀請碼雜湊、限次與通知寫入，留給後續的後端 change；範例層只是讓畫面可以完整操作，**不能真的跨帳號互動**
- 不改通知後端與通知中心：`friend_nudge` 通知類型與「好友提醒」設定開關要等後端；這次小窗與通知中心的呈現只在範例層模擬
- 不做排行、留言、動態、推播
- 不做圖片上傳的大頭貼（用吉祥物頭像）

## Impact

- 影響檔案：`src/features/friend/`（新增）、`src/types/api/friends.ts`（新增）、`src/app/router.tsx`、`src/app/AppLayout.tsx`、`src/features/user/components/profile/SettingsSections.tsx`、`src/locales/zh-TW.ts`
- 風險：範例層用 localStorage，換裝置或清除資料就沒有；對方的資料是內建的範例好友，不是真人
- 規格沒寫的數值（好友人數上限 50、備註 20 字、邀請碼 8 碼、5 秒收起）依 PR #223 標為暫定
- Affected specs: none
