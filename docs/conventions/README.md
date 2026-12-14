# 開發慣例

團隊開發的共同約定。

| 檔案                                               | 內容                                                       | 何時讀                            |
| -------------------------------------------------- | ---------------------------------------------------------- | --------------------------------- |
| [naming-and-structure.md](naming-and-structure.md) | 資料夾結構、檔名、元件與變數命名                           | 新增檔案、元件、Hook 前           |
| [code-style.md](code-style.md)                     | 格式化、Lint、TypeScript 規則與設定檔說明                  | 第一次設定環境；Lint 報錯看不懂時 |
| [react-patterns.md](react-patterns.md)             | 元件拆分、props、狀態、資料取得、表單、錯誤處理            | 寫元件與串接 API 時               |
| [design-system.md](design-system.md)               | 設計變數、共用元件與狀態、App 框架、數值顯示               | 寫畫面與樣式時                    |
| [git-workflow.md](git-workflow.md)                 | 分支一覽、命名、PR 審查與合併、發佈與 hotfix               | 開分支、開 PR、發佈前             |
| [commit.md](commit.md)                             | Commit 訊息格式、type 與 scope                             | 每次 commit 前                    |
| [issue.md](issue.md)                               | Issue 類型與模板、模組、跨模組影響、標籤、看板、完成的定義 | 開 issue 前                       |

## 技術選型

| 項目         | 採用                                                         | 寫法見                                                   |
| ------------ | ------------------------------------------------------------ | -------------------------------------------------------- |
| 框架         | Vite + React + TypeScript                                    | [code-style.md](code-style.md)                           |
| 套件管理工具 | npm                                                          | 文件中的指令一律用 npm                                   |
| 後端         | Supabase（Auth、資料庫、儲存），前端隔一層介面               | [react-patterns.md](react-patterns.md)「API 與資料取得」 |
| 樣式         | Tailwind CSS                                                 | [react-patterns.md](react-patterns.md)「樣式」           |
| 部署         | Vercel（`dev` 分支部署到 <https://daemon-run.vercel.app>）   | [supabase/README.md](../../supabase/README.md)「轉發」   |
| 測試         | Vitest + Testing Library                                     | [react-patterns.md](react-patterns.md)「測試」           |
| E2E 測試     | Playwright（Chromium、WebKit 手機尺寸，只在本機執行）        | [react-patterns.md](react-patterns.md)「測試」           |
| 其他套件     | React Router、TanStack Query、React Hook Form、Zod、Recharts | [react-patterns.md](react-patterns.md)「套件」           |

將來可能從 Supabase 改為自建後端，所以元件與 Hook 不直接依賴 Supabase；換後端時只換各功能的 API 實作。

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
| `vercel.json`                         | Vercel 轉發 `/api/` 到 Supabase、前端路由回傳首頁     |

## 規則等級

- **必須**：Lint、格式檢查或 Code Review 會擋下。
- **建議**：沒照做不會擋，但除非有理由，請照做。
- **待討論**：團隊還沒決定，暫時不要自行選定，先在群組提出。

## 待討論

| 項目                                | 影響                          |
| ----------------------------------- | ----------------------------- |
| 正式環境（部署分支、Supabase 專案） | CI／CD、環境變數、hotfix 流程 |
| E2E 測試工具                        | 跨頁流程的驗收方式            |

## 修改慣例

改慣例走 PR，並在團隊群組告知。設定檔與本資料夾文件要同時更新。
