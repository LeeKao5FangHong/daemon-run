## Context

PR #127 在 PR #114 的視覺格式統一之後新增深色模式。色票原本是 CSS 變數，所以深色版主要靠覆寫變數，元件幾乎不用改；少數寫死顏色或放在彩色底上的元件另外處理。本 change 補回 Spectra 文件，所有需求標暫定（規格尚未收錄，見 proposal）。

## Goals / Non-Goals

**Goals:**

- 預設跟隨瀏覽器，個人偏好可手動切換並記在這個瀏覽器。
- 用覆寫色票變數達成深色版，彩色底上的字維持深藍、可讀。
- 404 頁面不需要登入、淺色與深色都能看。

**Non-Goals:**

- 不存到帳號或後端。
- 不逐頁保證所有畫面的深色版（已驗證歡迎、首頁、紀錄總覽、設定）。

## Decisions

### 外觀記在 localStorage，沒有選擇時跟隨系統

鍵 `daemon-run:theme`，值 `dark` 或 `light`；沒有值就跟隨 `prefers-color-scheme`。結果寫到 `<html data-theme="dark|light">`，`main.tsx` 啟動時套用。測試環境沒有完整 `matchMedia` 時，監聽用可選呼叫避免當掉。

### 深色版覆寫色票變數，並用自訂變體 night

Tailwind 自訂變體 `night` 對應 `html[data-theme='dark'] &`。`index.css` 在深色下覆寫 `--color-primary`、`surface`、`cream`、`line`、`muted`、`disabled-*` 等變數；深藍固定的 `--color-ink` 供彩色底與表情使用。

| 變數 | 深色值 |
| ---- | ------ |
| primary | `#f2f7fc` |
| surface（卡片） | `#12355d`，hover `#1b4673` |
| cream（頁底） | `#0c2748` |
| line | `#2b4f7c` |
| muted | `#a9bfd6`，placeholder `#8fa8c4` |
| disabled-text | `#b4c9e2` |
| ink（固定深藍） | `#0a3f77` |

### 彩色底上的字維持深藍

規則放在 `@layer base`：`bg-lime`、`bg-green`、`bg-yellow`、`bg-pink`、`bg-sky`、`bg-rose`、`bg-activity-*` 的元素把變數重設回深藍並設 `color`。放在較低的層，元件自己的 `text-*`（例如停用字色）才蓋得過去。變體開頭的類別（如 `enabled:bg-sky`）不會被這條規則涵蓋，需要明確的 `night:` 類別。

### 404 頁面放在不守門的路由

`path: '*'` 放在登入守門之外，登入前後都看得到。插圖是靜態 SVG，不做動畫，依 Penpot 元件庫「跌倒 Fall 404」的修正版繪製；背景沿用登入頁的草地。

### 已隱藏標籤放在「已編輯」左邊

用列表卡片既有的「已隱藏」文字，樣式與「已編輯」相同。

## Implementation Contract

- `useDark()` 以 `useSyncExternalStore` 讀取外觀；個人偏好開關即時切換並寫入 `localStorage`。
- 深色版背景（地景、頁首山、計時頁一律夜晚版）依 `useDark()` 切換。
- 404：標題「找不到這個頁面」，說明與「回首頁」按鈕；按鈕導到 `/`，未登入時由守門導向歡迎頁。
- 詳情頁：`isHidden` 為真時才顯示「已隱藏」。
- 文字集中在 `src/locales/zh-TW.ts`（NFR-COM-11）。

## Risks / Trade-offs

- 沒有深色設計稿：配色是使用者逐項指定，之後如有設計稿以設計稿為準。
- 寫死顏色或變體開頭的類別可能漏改，未驗證的畫面可能有漏。

## Open questions

- 深色模式、404 與「已隱藏」標籤是否納入規格。
