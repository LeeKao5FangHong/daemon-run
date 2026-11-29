<!--
PR 標題照 commit 格式：<類型>(<模組>): <描述>，例：feat(record): 跑步紀錄支援暫停與繼續
squash 合併時，PR 標題就是最後的 commit 訊息。規範見 docs/conventions/git-workflow.md
-->

## 關聯 Issue

Closes #

## 變更內容

-

## 對應規格

<!-- FR／AC 編號；沒有就寫「無」 -->

## Spectra change

<!-- change 名稱與 /spectra-verify 結果；沒有建立 change 就寫「無」 -->

## 截圖

<!-- 有畫面變動時必附 -->

## 檢查清單

- [ ] PR 標題符合 commit 格式
- [ ] `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run build` 通過
- [ ] 驗收條件都有對應的測試
- [ ] 跨模組影響中勾選的模組已確認沒被破壞
- [ ] 有畫面變動已附截圖
