<!-- SPECTRA:START v1.3.0 -->

# Spectra Instructions

This project uses Spectra for Spec-Driven Development(SDD). Specs live in `docs/spectra/specs/`, change proposals in `docs/spectra/changes/`.

## Use `$spectra-*` skills when:

- An explicitly requested Spectra decision needs structure → `$spectra-discuss`
- User explicitly requests a Spectra change proposal → `$spectra-propose`
- Continue tasks for an identified change → `$spectra-apply`
- Update requirements or plans for an identified change → `$spectra-ingest`
- Check implementation matches artifacts → `$spectra-verify`
- Review implementation quality and logic issues → `$spectra-review`
- Analyze artifact consistency before coding → `$spectra-analyze`
- Audit security sharp edges → `$spectra-audit`
- Check stale changes before resuming → `$spectra-drift`
- Debug a concrete bug systematically → `$spectra-debug`
- Implementation is done → `$spectra-archive`
- Commit only files related to a specific change → `$spectra-commit`

Explicit skill invocation takes precedence. Apply existing authorization within its unchanged scope.

## Workflow

discuss? → propose → apply ⇄ ingest → verify / review → archive

- `discuss` is optional — skip if requirements are clear
- Requirements change mid-work? Plan mode (`/plan`) → `ingest` → resume `apply`

## Parked Changes

Changes can be parked（暫存）— temporarily moved out of `docs/spectra/changes/`. Parked changes won't appear in `spectra list` but can be found with `spectra list --parked`. To restore: `spectra unpark <name>`. The `$spectra-apply` and `$spectra-ingest` skills disclose parking and restore when the named operation is already explicitly requested; respect a known refusal, otherwise ask for missing authorization.

<!-- SPECTRA:END -->

# AGENTS.md

運動紀錄 App（健走、跑步、自行車）。前端 Vite + React + TypeScript。

## 規格來源

本專案有兩個規格資料夾，分工如下。上方 Spectra 段落的「Specs live in `docs/spectra/specs/`」指的是 Spectra 管理的系統行為紀錄，產品需求一律以 `docs/specs/` 為準。

| 資料夾                  | 內容                                                                     | 誰維護                           |
| ----------------------- | ------------------------------------------------------------------------ | -------------------------------- |
| `docs/specs/`           | 產品需求：FR／NFR／AC 編號表格（繁體中文）。**唯一的需求來源**           | 團隊手動修改，走 PR              |
| `docs/spectra/changes/` | 每次變更的 proposal、design、tasks 與 spec 差異                          | Spectra（`/spectra-propose` 等） |
| `docs/spectra/specs/`   | 已實作的系統行為（英文 Requirement／Scenario），由 change 封存時合併產生 | Spectra（`/spectra-archive`）    |

- Spectra change 必須引用 `docs/specs/` 的 FR／AC 編號；Scenario 名稱以 AC 編號開頭。細則見 `docs/spectra/config.yaml`。
- 兩者不一致時以 `docs/specs/` 為準，並回報差異；不要在 change 裡修改 `docs/specs/`。
- 需求本身要改時，先改 `docs/specs/`（獨立 PR），再建立或更新 change。

## 讀規格的方式

1. 開發前先讀 [docs/specs/INDEX.md](docs/specs/INDEX.md)，只打開與任務相關的檔案，不要一次讀完整個資料夾。
2. 模組的資料模型與參數在該模組的 `README.md`；功能細節在各功能檔。
3. 碰到 `NFR-COM-xx` 時，再讀 [docs/specs/shared/nfr-common.md](docs/specs/shared/nfr-common.md)。
4. 名詞或程式名稱不確定時，查 [docs/specs/shared/glossary.md](docs/specs/shared/glossary.md)，並照用其中的英文名稱。
5. 用編號搜尋定位需求，例如 `grep -rn "FR-KCAL-03" docs/specs`。

## 開發慣例

寫程式前先讀 [docs/conventions/README.md](docs/conventions/README.md)，再依任務打開需要的檔案：

- 新增檔案、元件、Hook：[naming-and-structure.md](docs/conventions/naming-and-structure.md)
- 格式、Lint、TypeScript：[code-style.md](docs/conventions/code-style.md)
- 元件、狀態、API、表單、錯誤處理：[react-patterns.md](docs/conventions/react-patterns.md)

技術選型見 [docs/conventions/README.md](docs/conventions/README.md)「技術選型」；要加入其中沒有的套件時先問使用者，同意後依 [react-patterns.md](docs/conventions/react-patterns.md)「套件」在 PR 說明用途與注意事項。標為「待討論」的項目（例如 E2E 測試工具），不要自行選定，先回報。完成前執行 `npm run lint`、`npm run format:check`、`npm run typecheck`。

## Git、Commit 與 Issue

規則見 [docs/conventions/commit.md](docs/conventions/commit.md)、[git-workflow.md](docs/conventions/git-workflow.md)、[issue.md](docs/conventions/issue.md)。重點：

- Commit 格式：`<type>(<scope>): <中文 subject>`，header 不超過 72 字元（中文約 36 字），結尾不加句號。
  - type：`feat` `fix` `refactor` `perf` `docs` `test` `build` `ci` `chore` `style` `revert`
  - scope：`user` `record` `history` `edit` `notify` `badge` `common` `deps`，跨多個模組時省略
  - body 說明原因，有對應規格時寫 FR／AC 編號；footer 寫 `Closes #<issue>`
- `/spectra-commit` 產生的訊息也必須符合上述格式，不使用 `spectra(<change>):` 前綴。
- 分支：從 `dev` 開 `<type>/<issue 編號>-<英文描述>`，PR 標題照 commit 格式，squash 合回 `dev`。不要直接 commit 到 `main` 或 `dev`。
- Spectra change 名稱為 `<issue 編號>-<英文描述>`，與分支 `/` 後面那段相同。
- 開 issue 時使用 `create-issue` skill（Claude Code：`/create-issue`；Codex：`$create-issue`）。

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
