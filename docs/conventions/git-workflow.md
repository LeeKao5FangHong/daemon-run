# 分支與合併流程

以 `main` 與 `dev` 兩條長期分支為主的簡化 Git Flow。Commit 訊息格式見 [commit.md](commit.md)，Issue 寫法見 [issue.md](issue.md)。

## 分支一覽

### 長期分支

受分支保護，不能直接 push。

| 分支   | 用途                                                                   | 合到哪裡 | 合併方式     |
| ------ | ---------------------------------------------------------------------- | -------- | ------------ |
| `main` | 穩定版本：Demo、對外展示、正式部署都用這條，任何時候都要能正常執行     | —        | —            |
| `dev`  | 開發整合：完成的功能先合到這裡一起測試，可以暫時有小問題，但要能 build | `main`   | merge commit |

### 短期分支

合併後刪除。前綴與 Issue 類型相同。

| 前綴        | 用途                                      | 從哪裡開 | 合到哪裡                         | 合併方式 |
| ----------- | ----------------------------------------- | -------- | -------------------------------- | -------- |
| `feat/`     | 新功能、功能改善                          | `dev`    | `dev`                            | squash   |
| `fix/`      | 修正 `dev` 上的錯誤                       | `dev`    | `dev`                            | squash   |
| `refactor/` | 重構：行為不變，改寫程式結構              | `dev`    | `dev`                            | squash   |
| `perf/`     | 效能改善                                  | `dev`    | `dev`                            | squash   |
| `test/`     | 新增或修改測試                            | `dev`    | `dev`                            | squash   |
| `docs/`     | 規格、慣例、README 等文件                 | `dev`    | `dev`                            | squash   |
| `build/`    | 套件、建置設定                            | `dev`    | `dev`                            | squash   |
| `ci/`       | CI 設定                                   | `dev`    | `dev`                            | squash   |
| `chore/`    | 其他雜項                                  | `dev`    | `dev`                            | squash   |
| `revert/`   | 還原 `dev` 上已合併的變更（可不開 issue） | `dev`    | `dev`                            | squash   |
| `hotfix/`   | 緊急修正 `main` 上的問題（P0）            | `main`   | `main`，之後 `main` 再合回 `dev` | squash   |

- `design` 類 issue 沒有分支；設計稿在 Penpot，完成時把連結填進 issue。所有設計完成後，另開 `docs` issue 把設計稿整理成文字檔 `docs/design/README.md`，給開發與 AI 閱讀。
  - [03 設計規格 Spec](https://design.penpot.app/?screen=workspace&team-id=e7ca6b81-c0d3-8029-8009-072f0a24ac2c&file-id=7d3e61e0-34c6-81f6-8009-0631e8a8578a&page-id=b445a353-ec98-8010-8009-068f4755a599)
  - [03-2 #19 設計規格補充（含 Tailwind 色票）](https://design.penpot.app/?screen=workspace&team-id=e7ca6b81-c0d3-8029-8009-072f0a24ac2c&file-id=7d3e61e0-34c6-81f6-8009-0631e8a8578a&page-id=fdbbd20d-5d2f-8016-8009-09b5340341b4)
  - [04 元件庫 Components](https://design.penpot.app/?screen=workspace&team-id=e7ca6b81-c0d3-8029-8009-072f0a24ac2c&file-id=7d3e61e0-34c6-81f6-8009-0631e8a8578a&page-id=eb93bc73-11d2-80f0-8009-08aa0f22c007)
- 不設 `release/`。之後需要邊測發佈版本、邊繼續開發時再加。

```
main  ●───────────────●─────────●───────────  ← tag v0.1.0、v0.2.0
       \             ↗ \       ↗ ↘
dev     ●──●──●──●──●───●──●──●───●────────   ← hotfix 合進 main 後，main 再合回 dev
            ↖squash  ↖squash
          feat/23   fix/31          hotfix/40 從 main 開、合回 main
```

## 分支命名

格式：`<類型>/<issue 編號>-<英文描述>`

```
feat/23-pause-resume
fix/31-kcal-not-recalculated
hotfix/40-login-crash
```

- 只用小寫英文、數字與 `-`；描述 2–5 個單字。
- 一個分支只對應一張 issue、一個 Spectra change。change 名稱用分支 `/` 後面那段，例如 `23-pause-resume`。
- 沒有 issue 的分支只限 `revert/`，以及很小的 `chore/`（例如修錯字），格式為 `<類型>/<英文描述>`。

## 開發流程

1. **開分支**：先更新 `dev` 再開分支。

   ```bash
   git switch dev
   git pull
   git switch -c feat/23-pause-resume
   ```

2. **開發中**
   - `dev` 有新東西時，用 `git rebase dev` 同步，衝突在自己的分支解決。已推上去且有別人一起用的分支不要 rebase，改用 `git merge dev`。
   - 分支盡量在 3–5 天內合併；做太久代表 issue 太大，要拆。
   - 還沒完成就想讓組員看，開 Draft PR。
   - 不要從別人還沒合併的分支再開分支。

3. **開 PR 到 `dev`**
   - PR 標題照 commit 格式，例如 `feat(record): 跑步紀錄支援暫停與繼續`。squash 合併時這行就是最後的 commit 訊息。
   - 描述寫 `Closes #23`；有畫面變動附截圖。
   - 開 PR 前本機通過：`npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run build`。之後由 CI 自動檢查。

4. **審查與合併**
   - 需要 **4 位組員 approve**（作者本人不算）。
   - **最後一位 approve 的人負責按下合併**，使用 squash merge。
   - 合併後分支自動刪除。

## 發佈到 `main`

1. 每個里程碑（例如每次 Demo 前）從 `dev` 開 PR 到 `main`，標題例如 `chore: 發佈 v0.2.0`。
2. 一樣需要 4 位 approve，由最後一位 approve 的人合併。
3. 這一步用 **merge commit**，不用 squash，避免 `main` 與 `dev` 的歷史分岔、之後一直衝突。
4. 合併後在 `main` 打 tag：

   ```bash
   git switch main
   git pull
   git tag -a v0.2.0 -m "v0.2.0"
   git push origin v0.2.0
   ```

### 版本號

採用語意化版本 `vMAJOR.MINOR.PATCH`，MVP 完成前維持 `0.x`。

| 變動                     | 改哪一位 | 例子                |
| ------------------------ | -------- | ------------------- |
| 一般里程碑發佈（新功能） | MINOR    | `v0.1.0` → `v0.2.0` |
| 只有 hotfix              | PATCH    | `v0.2.0` → `v0.2.1` |
| MVP 完成、第一個正式版本 | MAJOR    | `v0.x.x` → `v1.0.0` |

## 緊急修正（hotfix）

1. `main` 上出現 P0 問題（閃退、資料遺失、Demo 無法進行）時，從 `main` 開 `hotfix/<issue>-<描述>`。
2. PR 到 `main`，審查與合併規則同上，合併後打 PATCH 版本 tag。
3. 接著開 PR 把 `main` 合回 `dev`（merge commit），避免下次發佈時把錯誤帶回去。

## GitHub 設定

由 repo 管理者在 Settings 設定一次：

- **Branches → Branch protection（`main`、`dev`）**
  - Require a pull request before merging，Required approvals：4
  - Require status checks to pass（加入 CI 後設定）
  - `dev` 的必要檢查包含 `migration order`、`migration apply`，並開啟 Require branches to be up to date before merging：別的 PR 先合併後，要更新分支、重新檢查 migration 的順序才能合併
  - 禁止直接 push、禁止 force push
- **General → Default branch**：改為 `dev`。PR 預設開到 `dev`，而且 `Closes #23` 只有在合併進預設分支時才會自動關閉 issue。
- **General → Pull Requests**
  - 允許 Squash merging 與 Merge commits，關閉 Rebase merging
  - Squash merge 的 commit 訊息預設用 PR 標題
  - 開啟 Automatically delete head branches
