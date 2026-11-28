---
name: create-issue
description: 'Draft and open a GitHub issue for this project following docs/conventions/issue.md, linked to the FR/AC IDs in docs/specs. Use when the user asks to create, write, or open an issue, or to turn a requirement, bug report, or task into an issue.'
argument-hint: '[需求、錯誤描述或任務]'
---

為本專案撰寫 GitHub issue，必要時接著建立 Spectra change。規則以 `docs/conventions/issue.md` 為準；本檔只描述步驟，兩者不一致時以 `issue.md` 為準。

## 步驟

1. **讀規範**：讀 `docs/conventions/issue.md`。

2. **判斷類型與模組**
   - 類型：`feat` `fix` `design` `refactor` `perf` `docs` `test` `build` `ci` `chore` `epic`。不要用 `style`、`revert`。
   - 模組代碼：`user` `record` `history` `edit` `notify` `badge` `common`，子功能照 `issue.md` 第 3 節。
   - 一張 issue 只處理一件事；需求太大時改成 `epic`，並列出建議的子 issue（順序 `design` → `feat` → 其他），但不要自行開出子 issue。
   - 無法判斷時，提出最可能的選項請使用者確認。

3. **找出對應規格**（`feat`、`fix`、`epic`）
   - 讀 `docs/specs/INDEX.md`，只打開相關的功能檔。
   - 列出對應的 FR／AC 編號；驗收條件直接引用 AC 的預期結果，數字與用語不改。
   - 只能對應到「後續」「待討論」的項目，或找不到對應編號時，先告訴使用者，不要自己補需求。

4. **評估跨模組影響**
   - 參考 `issue.md` 第 4 節的常見情境，以及規格裡的相依（front matter 的 `depends_on`）。
   - 每個受影響的模組寫一句：「受影響的功能 → 需處理／不需處理 → 處理方式」。沒有就寫「無」。
   - 需要其他模組額外開發時，提醒使用者先在站立會議討論，不要另開 issue。

5. **搜尋重複**：若可用 `gh`，執行 `gh issue list --search "<關鍵字>" --state all`；找到相似的就列給使用者看。

6. **撰寫草稿**
   - 標題：`<類型>(<模組>): <中文描述>`。
   - 內文依 `.github/ISSUE_TEMPLATE/` 對應模板的欄位順序，以 Markdown 標題（`### 欄位名稱`）撰寫；必填欄位都要有內容，`feat` 的 Out of scope 必填。
   - 標籤：類型、模組各一個，優先級依 `issue.md` 第 5 節的定義建議一個（P0–P3），並說明理由。

7. **確認後才建立**
   - 把標題、標籤與完整內文給使用者看，取得明確同意後才建立。使用者要求修改就重新顯示。
   - 建立：把內文寫進暫存檔，執行
     `gh issue create --title "<標題>" --body-file <暫存檔> --label <類型> --label <模組> --label <優先級>`
   - 標籤不存在而失敗時，回報缺少哪些標籤，請使用者決定是否建立；不要自行建立標籤或移除標籤後重試。
   - 沒有 `gh` 或未登入時，輸出可直接貼上的 Markdown，請使用者手動建立。

8. **接續**（只說明，不自動執行）
   - 回報 issue 編號與網址。
   - 分支名稱：`<類型>/<issue 編號>-<英文描述>`（2–5 個小寫英文單字）。
   - `feat`／`fix`：建議以這張 issue 為需求來源執行 `/spectra-propose`，change 名稱為 `<issue 編號>-<英文描述>`。其他工作類型沒有使用者看得到的行為變化時不需要 change；`design` 不建立 change。

## 注意

- 不要在未經同意的情況下建立、修改或關閉 issue。
- 不要修改 `docs/specs/`；規格有問題時在 issue 的「相關連結」或內文註明，並告知使用者。
