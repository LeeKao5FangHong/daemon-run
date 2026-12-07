## 1. 驗證 GitHub 設定（不涉及 AC，也不改程式，所以不需 lint／typecheck）

- [x] 1.1 標籤齊全：執行 `gh label list --repo LeeKao5FangHong/daemon-run --limit 100`，輸出包含 `issue.md` 第 5 節的所有模組、類型、P0–P3、層級、狀態標籤，且名稱與顏色分類一致；缺的用 `gh label create` 補上。
- [x] 1.2 預設分支與合併設定：`gh api repos/LeeKao5FangHong/daemon-run` 回傳 `default_branch` 為 `dev`、`allow_rebase_merge` 為 false、`delete_branch_on_merge` 為 true、`squash_merge_commit_title` 為 `PR_TITLE`。
- [x] 1.3 分支保護：`gh api repos/LeeKao5FangHong/daemon-run/rulesets/26822941` 與 `.../28626799` 顯示套用在 `refs/heads/main`、`refs/heads/dev`，含 pull_request（approve 數 4）、deletion、non_fast_forward，bypass 為空；並確認直接 push 到 `dev` 被拒絕（用 `git push --dry-run` 或對照 ruleset 內容，不得真的推內容）。 [after: 1.2]

## 2. 測試 issue 與收尾

- [x] 2.1 確認 #1 的 issue 表單已合進 `dev`（`git log dev -- .github/ISSUE_TEMPLATE` 有紀錄）；未合併時停在這裡並回報，不自行繞過。 [after: 1.3]
- [x] 2.2 在瀏覽器打開 `/issues/new/choose` 與其中一種表單（其他工作），確認標題、類型、模組、子功能、目的等欄位都出現且必填標示正常；經討論不另開測試 issue，所以不送出。
- [x] 2.3 把 1.1–2.2 的結果寫成 issue #2 留言，勾選「完成條件」三項與「測試 issue」項目，並把 Open questions 中兩個 ruleset 重複與 4 位 approve 人數問題交給管理者決定。 [after: 2.2]
