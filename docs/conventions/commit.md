# Commit Message 規範

採用 Conventional Commits 格式。類型與 Issue 類型相同，scope 使用模組代碼。分支與合併方式見 [git-workflow.md](git-workflow.md)。

## 1. 格式

```
type(scope): subject

body

footer
```

- **Header**（第一行）必填；`scope` 可省略。
- **Body** 與 **Footer** 選填。
- Header 不超過 72 字元；中文約 36 字以內。

### 範例

```
feat(record): 跑步紀錄支援暫停與繼續

暫停期間不計時、不計熱量與努力值，對應 FR-REC-07。

Closes #23
```

## 2. Type（類型）

與 Issue 類型相同（`style`、`revert` 只用於 commit，不開 issue）。

| Type       | 說明                                           |
| ---------- | ---------------------------------------------- |
| `feat`     | 新增功能、功能改善                             |
| `fix`      | 修正錯誤                                       |
| `refactor` | 重構：不是新功能也不是修錯誤                   |
| `perf`     | 提升效能                                       |
| `docs`     | 只修改文件（規格、慣例、README、註解）         |
| `test`     | 新增或修改測試                                 |
| `build`    | 建置系統或外部相依套件（npm、Vite 設定）       |
| `ci`       | CI 設定與腳本（GitHub Actions 等）             |
| `chore`    | 其他不修改 `src` 或測試的雜項                  |
| `style`    | 不影響邏輯的程式碼格式調整（空白、分號、縮排） |
| `revert`   | 還原先前的 commit                              |

> `style` 指的是**程式碼格式**，不是 CSS 樣式。修改畫面樣式請依情況用 `feat` 或 `fix`。

## 3. Scope（範圍）

使用模組代碼，與 Issue 標題、標籤及 `src/features/` 資料夾名稱一致。

| Scope     | 模組                                    |
| --------- | --------------------------------------- |
| `user`    | 會員                                    |
| `record`  | 運動紀錄                                |
| `history` | 紀錄查閱                                |
| `edit`    | 紀錄編修                                |
| `notify`  | 通知                                    |
| `badge`   | 徽章                                    |
| `common`  | 共用：架構、共用元件、CI、部署、文件    |
| `deps`    | 只升級或新增套件，例如 `build(deps): …` |

修改橫跨多個模組時省略 scope；如果其實是兩件事，拆成兩個 commit。

```
fix(edit): 修改運動時間後熱量未重新計算
build(deps): 升級 react 至 19.3.0
```

## 4. Subject（標題）

- 使用**中文**；type 與 scope 用英文。
- 描述「做了什麼」，約 25 字以內。
- 結尾不加句號。
- 程式名稱、套件名稱保留英文原文。

| ✅ 好的寫法                             | ❌ 不好的寫法     |
| --------------------------------------- | ----------------- |
| `feat(user): 新增個人頭像上傳`          | `feat: 更新`      |
| `fix(user): 處理登入逾時後未導回登入頁` | `fix: Fixed bug.` |
| `refactor(record): 拆分熱量計算函式`    | `修改了一些東西`  |

## 5. Body（內文）

- 說明**為什麼**要改，以及和原本行為的差異。
- 有對應的規格時寫出編號，例如 `對應 FR-KCAL-02、AC-KCAL-03`。
- 每行不超過 100 字元，可用條列：

```
refactor(record): 統一熱量計算的錯誤處理

- 各計算函式重複的 try/catch 抽成 handleCalcError
- 錯誤訊息改由 locales 提供
```

## 6. Footer（頁尾）

### 關聯 Issue

```
Closes #123
Refs #45, #67
```

- `Closes #123`：解決第 123 號 Issue。合併進預設分支後，GitHub 會自動關閉該 Issue。也可寫 `Fixes #123`、`Resolves #123`。
- `Refs #45, #67`：只建立關聯，不關閉 Issue。多個編號用逗號分隔。

> 採用 squash merge 時，最終 commit 訊息來自 PR 標題與描述；`Closes #` 寫在 PR 描述即可。

### 破壞性變更

改動會讓其他組員必須跟著調整時（共用的介面或型別、資料庫欄位、環境變數、路由網址），標為破壞性變更：

- header 的 type 或 scope 後面加 `!`，例如 `feat(user)!:`。
- footer 寫 `BREAKING CHANGE: <說明>`，說明改了什麼、其他人要怎麼配合。
- squash 合併時，PR 標題也要帶 `!`，PR 描述寫上同一段 `BREAKING CHANGE:`。

```
feat(user)!: 個人資料改用 weightKg 欄位

原本的 weight 欄位單位不明，改為公斤。

BREAKING CHANGE: profiles.weight 改名為 weightKg，
本機資料庫需重新執行 migration
Closes #42
```

## 7. 其他原則

1. **一個 commit 只做一件事**：不要把修錯誤和新功能混在同一個 commit。
2. **commit 前先確認**：用 `git diff --staged` 檢查要提交的內容。
3. **避免無意義訊息**：如 `update`、`fix bug`、`wip`、`123`。
4. 功能分支上的零碎 commit 不必整理，合併時會 squash；但 PR 標題必須符合本規範。

## 8. 自動檢查

`commitlint.config.mjs` 定義了允許的 type、scope 與長度，由 husky 的 `.husky/commit-msg` hook 在每次 commit 時檢查。`npm install` 時會透過 `prepare` script 自動設定 hook，不需要另外安裝。

格式不符的 commit 會被擋下。不要用 `--no-verify` 略過檢查。

## 9. 快速對照表

```
feat:     新功能
fix:      修錯誤
refactor: 重構
perf:     效能
docs:     文件
test:     測試
build:    建置／套件
ci:       CI 設定
chore:    雜項
style:    格式（不影響邏輯）
revert:   還原
```
