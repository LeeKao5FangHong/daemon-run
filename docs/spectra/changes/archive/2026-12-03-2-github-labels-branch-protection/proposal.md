## Why

Issue #2（chore(common)）：讓 GitHub 設定符合 `docs/conventions/git-workflow.md` 與 `issue.md`。標籤用來依模組、優先級篩選 issue；分支保護確保每個 PR 都經過審查，沒人能直接 push 到 `main`／`dev`。

本次沒有對應的 `docs/specs/` FR／NFR／AC 編號（只改 GitHub 設定，不改產品行為），所以不引用任何編號。

## What Changes

issue 內大部分設定已由管理者完成（見 issue #2 留言），本 change 負責把「剩下的驗證」做完並留下紀錄：

- 驗證標籤：`gh label list` 要包含 `issue.md` 第 5 節的模組、類型、優先級 P0–P3、層級、狀態標籤（現況 38 個，含 GitHub 預設標籤 `bug`、`enhancement` 等，已決定保留）。
- 驗證預設分支為 `dev`。
- 驗證 `main`、`dev` 的 ruleset：需 PR、4 位 approve、禁止刪除與 force push、只允許 squash 與 merge commit。
- 驗證 Pull Requests 設定：Squash 訊息用 PR 標題、合併後自動刪除分支、關閉 Rebase merging。
- 驗證直接 push 到 `dev` 會被拒絕（用不會留下變更的方式，例如 `git push --dry-run` 或確認 ruleset 內容）。
- 待 #1 的 issue 表單合進 `dev` 後，開一張測試 issue 確認 `.github/ISSUE_TEMPLATE/` 的表單欄位顯示正常，確認後關閉。
- 以上結果寫回 issue #2 並勾選完成條件。

## Non-Goals

- 不改任何程式碼、`docs/specs/` 或 `docs/conventions/`。
- 不新增 Required status checks 的設定內容：#4 負責，且 `protect-dev-main` ruleset 已先加上（見 Open questions）。
- 不調整標籤名稱、顏色或數量；不刪除 GitHub 預設標籤（已決定保留）。

## Impact

- Affected specs: none
- Affected code:
  - New: (none)
  - Modified: (none)；只涉及 GitHub repo 設定（Labels、Rulesets、Pull Requests 設定）與 issue #2 的勾選紀錄
  - Removed: (none)
- Compatibility: no capability-level observable behavior changes
- 跨模組影響：無（會員、運動紀錄、紀錄查閱、紀錄編修、通知、徽章皆不受影響）
- 前置條件：需要 repo 管理者權限；測試 issue 步驟 Blocked by #1 合併到 `dev`。

## Open questions

- 目前有兩個 ruleset 都套用在 `main`／`dev`：`需發 PR 的分支`（issue 留言提到的）與 `protect-dev-main`（規則相同，另外多了 Required status checks：`lint / format / typecheck / build`、`PR title format`）。前者是後者的子集，是否刪除前者以免日後改設定時漏改一邊？本 change 不自行刪除，請管理者決定。
- 4 位 approve 是否符合團隊人數？人數不足 4 人時 PR 會無法合併（所有人都沒有 bypass）。
