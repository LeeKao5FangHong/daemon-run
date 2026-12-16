<!-- 這些任務已在 PR #127（分支 feat/dark-scenery，提交 58bafe9 等）完成，補回文件；規格編號尚未建立，一律「暫定」。 -->

## 1. 深色模式偏好與配色

- [x] 1.1 （Dark mode preference (provisional)）個人偏好有「深色模式」開關（設計決定：外觀記在 localStorage，沒有選擇時跟隨系統），預設跟隨瀏覽器，切換立即生效並存在 `localStorage`；驗證：`PersonalSettings` 與 `theme` 的測試，瀏覽器實測切換後重新整理仍套用（暫定）
- [x] 1.2 （Dark appearance keeps text readable (provisional)）`index.css` 覆寫色票變數（設計決定：深色版覆寫色票變數，並用自訂變體 night），彩色底上的字與表情維持深藍，停用字色較淺；驗證：瀏覽器實測歡迎、首頁、紀錄、設定四頁，停用的「儲存」鈕字色為淺色（暫定）
- [x] 1.3 （Dark appearance keeps text readable (provisional)）編修紀錄卡片與紀錄列表同底色，已隱藏卡片透明度 70%；驗證：`EditHistoryPanel`、`ActivityListItem` 測試與瀏覽器實測（暫定）
- [x] 1.4 （Dark backgrounds (provisional)）地景、山、草地在深色下用夜晚版，紀錄頁一律夜晚版；驗證：瀏覽器實測首頁與計時頁背景（暫定）

## 2. 找不到頁面 [after: 1.1]

- [x] 2.1 （Not found page (provisional)）未知網址（設計決定：404 頁面放在不守門的路由）顯示吉祥物跌倒的靜態插圖、「404」、標題、說明與「回首頁」，登入前後都不導走；驗證：`router.test.tsx` 兩個 404 測試（暫定）
- [x] 2.2 （Not found page (provisional)）「回首頁」導到 `/`；驗證：`router.test.tsx` 的回首頁測試

## 3. 紀錄詳情已隱藏標籤

- [x] 3.1 （Hidden records are labeled on the detail page (provisional)）已隱藏的紀錄在「已編輯」左邊顯示「已隱藏」，未隱藏不顯示；驗證：`ActivityDetailPage.test.tsx` 的兩個隱藏標籤測試（暫定）

## 4. 收尾檢查

- [x] 4.1 `npm run lint`、`npm run format:check`（預覽補丁檔除外）、`npm run typecheck` 通過；相關測試通過
- [x] 4.2 NFR-COM-11：新增文字都在 `src/locales/zh-TW.ts`
- [ ] 4.3 另開 docs PR：在 `docs/specs/` 補深色模式、404、已隱藏標籤的規格（不在本 change 範圍）
