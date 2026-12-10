# add-icon 使用教學

新增圖示時，一次處理 Penpot 元件庫、React 元件、雲端硬碟與雲端 README。詳細步驟見同資料夾的 `SKILL.md`。

## 事前準備

1. 用 Claude Code 打開本專案，並先設定好 Penpot MCP
2. 在 Penpot 打開專案設計檔、啟用 MCP 外掛，使用期間不要關掉外掛視窗
3. 瀏覽器打開組內共用的 `icons` 雲端資料夾

## 使用方式

在 Claude Code 輸入 `/add-icon` 加上圖示名稱，例如：

```
/add-icon 貓
```

也可以附上 SVG 檔，或先在 Penpot 選好圖層。

## 過程

1. Claude 檢查 Penpot 連接。沒連上就停下來，請你重新連接後再說「好了」
2. 確認中文名、英文名與 README 分類；Claude 畫的圖要你看過同意
3. 檢查同名圖示。有同名就停下來，請你先問組員要沿用、取代還是換名稱
4. 你同意後，Claude 建立 React 元件、在 Penpot 元件庫新增圖示
5. Claude 打開 SVG 檔案位置。你把它拖進雲端 `icons` 資料夾
6. 打開雲端 `README.md`，在對應分類表格最後一格按 Tab 新增一列，貼上 Claude 給的 SVG 檔名、對應元件、中文

Claude 不會自己 commit 或 push，要的話再跟它說。
