# 開發慣例

團隊開發的共同約定。技術選型：Vite + React + TypeScript。

| 檔案                                               | 內容                                                       | 何時讀                            |
| -------------------------------------------------- | ---------------------------------------------------------- | --------------------------------- |
| [naming-and-structure.md](naming-and-structure.md) | 資料夾結構、檔名、元件與變數命名                           | 新增檔案、元件、Hook 前           |
| [code-style.md](code-style.md)                     | 格式化、Lint、TypeScript 規則與設定檔說明                  | 第一次設定環境；Lint 報錯看不懂時 |
| [react-patterns.md](react-patterns.md)             | 元件拆分、props、狀態、資料取得、表單、錯誤處理            | 寫元件與串接 API 時               |
| [git-workflow.md](git-workflow.md)                 | 分支一覽、命名、PR 審查與合併、發佈與 hotfix               | 開分支、開 PR、發佈前             |
| [commit.md](commit.md)                             | Commit 訊息格式、type 與 scope                             | 每次 commit 前                    |
| [issue.md](issue.md)                               | Issue 類型與模板、模組、跨模組影響、標籤、看板、完成的定義 | 開 issue 前                       |

## 設定檔

| 檔案                                  | 用途                                                  |
| ------------------------------------- | ----------------------------------------------------- |
| `.editorconfig`                       | 縮排、換行、編碼，所有編輯器通用                      |
| `.prettierrc.json`、`.prettierignore` | 程式碼格式                                            |
| `.oxlintrc.json`                      | Lint 規則（Vite 官方 React TS 範本預設使用 oxlint）   |
| `.gitattributes`                      | 統一換行為 LF，避免 Windows 與 macOS 互相改到整份檔案 |
| `.vscode/extensions.json`             | 建議安裝的 VS Code 擴充套件                           |
| `commitlint.config.mjs`               | Commit 訊息檢查規則（專案初始化後安裝，見 commit.md） |
| `.github/ISSUE_TEMPLATE/`             | Issue 表單：新功能、錯誤修正、設計、其他工作、Epic    |
| `.github/pull_request_template.md`    | PR 描述範本與檢查清單                                 |

## 規則等級

- **必須**：Lint、格式檢查或 Code Review 會擋下。
- **建議**：沒照做不會擋，但除非有理由，請照做。
- **待討論**：團隊還沒決定，暫時不要自行選定，先在群組提出。

## 待討論

| 項目                                       | 影響                                      |
| ------------------------------------------ | ----------------------------------------- |
| CSS 寫法（Tailwind、CSS Modules、SCSS 等） | 樣式檔放哪、class 命名、設計變數          |
| 後端是否使用 Supabase                      | API 層的寫法、型別產生方式                |
| 套件管理工具（npm、pnpm）                  | 文件中的指令以 npm 為例，決定後統一       |
| 下表「建議套件」是否採用                   | 見 [react-patterns.md](react-patterns.md) |

## 修改慣例

改慣例走 PR，並在團隊群組告知。設定檔與本資料夾文件要同時更新。
