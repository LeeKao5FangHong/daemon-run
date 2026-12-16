## 涵蓋的規格

- `docs/specs/01-member/profile.md`：個人偏好（深色模式開關是新增項目，規格尚未收錄）
- `docs/specs/04-record-edit/`、`docs/specs/03-record-view/`：紀錄詳情的「已隱藏」標籤（AC-EDIT-05 隱藏與取消隱藏）
- `docs/specs/shared/nfr-common.md`：NFR-COM-11（文字集中管理）
- Issue：#110（視覺格式統一；深色模式是新增項目，尚無專屬 issue）、PR #127

**規格缺口（暫定，需另開 docs PR 補）**：`docs/specs/` 沒有深色模式、404 頁面，也沒有規定紀錄詳情要標示「已隱藏」。本 change 依使用者在實作時逐項指定的內容整理，一律標「暫定」。

## Why

夜間使用時白底刺眼，且使用者希望能自己切換外觀並記在這個瀏覽器。網址不存在時沒有頁面可看，需要找不到頁面（404）；紀錄被隱藏後，詳情頁看不出它是隱藏的紀錄。

## What Changes

- 新增個人偏好「深色模式」開關：預設跟隨瀏覽器的外觀設定；調整後記在這個瀏覽器（`localStorage`），下次開啟與登入仍套用；純前端，不跟帳號走（暫定）。
- 整個 App 換深色版：背景全部換夜晚版、米白與白底改深藍底、文字與框線改淺色；彩色底上的字與表情五官維持深藍；停用字色較淺；紀錄與編修紀錄卡片、已隱藏卡片（透明度 70%）等個別顏色調整。
- 新增找不到頁面（404）：不存在的網址顯示吉祥物跑步被石頭絆倒的靜態插圖、「404」、說明與「回首頁」，登入前後都看得到（不限深色模式）。
- 紀錄詳情：已隱藏的紀錄在「已編輯」左邊顯示「已隱藏」標籤。
- 分享選單暫時拿掉「複製連結」（文字資源保留）。

## Non-Goals

- 不改規格文件：規格同步另開 docs PR。
- 不把深色模式存到帳號或後端。
- 其他尚未逐頁檢查的畫面，不保證深色版完整。

## Capabilities

### New Capabilities

- `dark-mode`：深色模式（偏好開關、記憶、跟隨系統、深色配色規則）（暫定）
- `not-found-page`：找不到頁面（404）（暫定）

### Modified Capabilities

- `activity-detail`：已隱藏的紀錄在詳情頁顯示「已隱藏」標籤（暫定）

## Impact

- 前端：`src/lib/theme.ts`、`src/styles/index.css`（色票變數與背景）、`src/features/user/components/profile/PersonalSettings.tsx`、各頁面與共用元件的深色字色與底色、`src/app/NotFoundPage.tsx`、`src/app/router.tsx`、`src/assets/mascot/mascot-fall.svg`、`src/features/history/components/ActivityDetailPage.tsx`、`src/locales/zh-TW.ts`。
- 跨模組影響：會員（設定）、紀錄查閱、紀錄編修、徽章、通知；純顏色與標籤，不改行為。

## Open questions

- 深色模式、404 的需求與驗收條件尚未在 `docs/specs/` 定義。
- 「已隱藏」標籤與分享「複製連結」暫時拿掉，是否寫入規格。
