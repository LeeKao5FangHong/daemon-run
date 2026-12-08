---
id: shared
title: 99 共用
module: shared
covers: [NFR-COM-01..12, ParamSet]
depends_on: []
status: draft
---

# 99 共用

跨模組的規範。功能頁只寫自己的需求，碰到以下內容時再來這裡查。

| 檔案                                       | 內容                                       | 何時讀                       |
| ------------------------------------------ | ------------------------------------------ | ---------------------------- |
| [glossary.md](glossary.md)                 | 詞彙表：中文名詞、程式名稱、說明           | 不確定名詞或欄位意思時       |
| [nfr-common.md](nfr-common.md)             | 共用非功能需求 NFR-COM-01..12 與功能頁對照 | 功能頁引用 NFR-COM-xx 時     |
| [data-conventions.md](data-conventions.md) | 單位、實體關聯、參數版本（ParamSet）       | 設計資料表、API 或計算邏輯時 |
| [api-errors.md](api-errors.md) | API 錯誤代碼、HTTP 狀態碼與對應需求 | 做 API 或處理錯誤訊息時 |
| [import-mapping.md](import-mapping.md)     | 網頁 GPS、GPX、FIT、HealthKit 欄位對應     | 做紀錄來源或匯入時           |
| [open-questions.md](open-questions.md)     | 跨模組待討論                               | 規劃或碰到未定事項時         |
