# AGENTS.md

運動紀錄 App（健走、跑步、自行車）。前端 React。規格書在 `docs/specs/`，以 repo 內的 .md 為準。

## 讀規格的方式

1. 開發前先讀 [docs/specs/INDEX.md](docs/specs/INDEX.md)，只打開與任務相關的檔案，不要一次讀完整個資料夾。
2. 模組的資料模型與參數在該模組的 `README.md`；功能細節在各功能檔。
3. 碰到 `NFR-COM-xx` 時，再讀 [docs/specs/shared/nfr-common.md](docs/specs/shared/nfr-common.md)。
4. 名詞或程式名稱不確定時，查 [docs/specs/shared/glossary.md](docs/specs/shared/glossary.md)，並照用其中的英文名稱。
5. 用編號搜尋定位需求，例如 `grep -rn "FR-KCAL-03" docs/specs`。

## 實作規則

- 測試以各功能檔的 AC 表為準：一列 AC（前提、操作、預期結果）對應至少一個測試，測試名稱帶 AC 編號。
- 元件、Hook 名稱照各功能檔的「元件」表。
- 內部一律存公制與 UTC，只在顯示時換算（見 shared/data-conventions.md）。
- 努力值只在後台計算與儲存，前台不顯示；前台的運動量指標是熱量。
- 只做標為 MVP 的項目；標為「後續」或寫在「待討論」的不要自行實作，先提出來。
- 規格與程式不一致、或規格有缺漏時，不要自行假設，先回報。

## 修改規格

- 改規格走 PR，和相關程式變更分開或在同一個 PR 內說明。
- 新增或改動編號時，保持編號連續，並同步更新檔案的 front matter `covers`、`docs/specs/INDEX.md`。
- 改動 NFR-COM 引用時，功能頁的「引用的共用非功能需求」表與 shared/nfr-common.md 的「功能頁對照」兩邊都要改。
