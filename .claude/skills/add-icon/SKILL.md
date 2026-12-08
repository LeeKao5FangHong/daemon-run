---
name: add-icon
description: 'Add a new icon everywhere the team keeps icons: the Penpot component library, a React component in the current project, and an SVG file plus README row that the user uploads to the shared Google Drive folder themselves. Use when someone makes, draws, or asks to add a new icon or SVG icon.'
argument-hint: '[中文名稱、SVG 檔案或 Penpot 圖層]'
---

把一個新圖示同步到四個地方：Penpot 元件庫、目前專案的 React 元件、Google 共用雲端硬碟、雲端的 README。前兩項由 Claude 做；雲端兩項由使用者自己做，Claude 只準備檔案和要填的內容，**不連接、不操作雲端**。

## 固定位置

| 項目        | 位置                                                                                |
| ----------- | ----------------------------------------------------------------------------------- |
| Penpot      | 頁面「04 元件庫 Components」，board「10 導覽與圖示 Header / Icon」，元件路徑 `Icon` |
| 雲端資料夾  | 組內共用的 `icons` 資料夾（使用者自己打開；不在這裡寫連結）                         |
| 雲端 README | 上述資料夾的 `README.md`                                                            |
| React 元件  | `src/components/icons/<Name>Icon.tsx`                                               |

## 步驟

### 1. 檢查 Penpot 連接（寫入任何東西之前）

呼叫 Penpot MCP 的 `high_level_overview`，再用 `execute_code` 讀目前檔案名稱與頁面清單。呼叫得到、且找得到「04 元件庫 Components」才算連接。沒有工具、呼叫失敗或開錯檔案都算未連接。出現多個連線（session）時，同一個檔案就任選一個並固定用它，不同檔案請使用者指定。

未連接時停下來，說明原因，請使用者自己重新連接（在 Penpot 開啟專案檔並啟用 MCP 外掛，連線期間不要關掉外掛視窗）。連上並重新檢查通過後才繼續。

### 2. 確認圖示資料

- 中文名稱（例：設定）、英文名稱（kebab-case，例：`settings`）、README 分類。缺的先提出建議再請使用者確認。
- 圖形來源：使用者給的 SVG、Penpot 上選取的圖層，或依描述繪製。自己畫的要先給使用者看過。
- 命名：SVG `icon-<英文>.svg`、元件 `<PascalCase>Icon`、Penpot 元件名稱與中文名一起讓人認得出來（沿用元件庫現有寫法）。

### 3. 檢查重複

在專案 `src/components/icons/`、Penpot `Icon` 元件裡找同名或同意思的圖示，並請使用者看一下雲端資料夾有沒有同名檔案。找到就停下來，告知使用者是哪一個、在哪裡，請使用者先詢問組員要沿用、取代還是換名稱。得到回覆前不寫入，也不覆蓋任何現有檔案或元件。

### 4. 整理 SVG

- 顏色一律 `currentColor`，不寫死色碼。
- 保留原本的 `viewBox`；線條圖示線寬 2、圓角端點，和現有圖示一致。
- 移除編輯器產生的 id、class、`<style>`、metadata。

### 5. 寫入

開始前列出要新增與修改的項目，使用者同意後依序執行（Penpot 是全組共用）。

1. **React 元件**：照同資料夾現有元件的寫法。

   ```tsx
   import { Icon, type IconProps } from './Icon';

   export function NameIcon(props: IconProps) {
     return (
       <Icon viewBox="0 0 24 24" {...props}>
         <path d="..." stroke="currentColor" strokeWidth={2} />
       </Icon>
     );
   }
   ```

   並把它加進 `Icon.test.tsx` 的 `ICONS`，跑該測試。專案沒有 `Icon.tsx` 時，照該專案現有的圖示寫法；看不出寫法就先問。

2. **Penpot**：用 `penpot_api_info` 確認 API 後，把 SVG 建成圖形、放進指定 board 的空位、轉成元件並設定名稱與路徑。匯入 SVG 會多一個背景矩形，要清掉它的外框和填色。匯出圖片確認沒有跑版或重疊。做完切回使用者原本的頁面。
3. **交給使用者上傳雲端**：把 `icon-<英文>.svg` 存成檔案（只給 SVG，不含 React 元件），在 Finder／檔案總管打開它的位置，然後給這段說明，三個欄位各自放在可複製的程式碼區塊：

   1. 把 `icon-<英文>.svg` 拖進雲端的 `icons` 資料夾。
   2. 打開 `README.md`，在「<分類>」表格最後一列後面加一列（游標放在最後一格按 Tab）：
      - SVG 檔名：`icon-<英文>.svg`
      - 對應元件：`NameIcon`
      - 中文：中文名

   分類是新的時，一併說明要新增的標題和表頭。

### 6. 回報

逐項寫出結果：已完成（附位置）、未完成（原因與要手動做的事）。雲端兩項在使用者回覆完成前列為「待你上傳」，不要寫成已完成。不要 commit 或 push，除非使用者要求。
