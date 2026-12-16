---
name: cloud-update
description: 'Bring a cloud Supabase project of this project (the shared dev project) up to date with its branch: push pending migrations, redeploy the api Edge Function, and push supabase/config.toml, after checking what each step would change. Use when the user asks to update, sync, deploy, or push to the dev project or the cloud backend, after a PR with backend changes is merged into dev, or when the cloud database, function, or Auth settings look out of date.'
argument-hint: '[dev]'
---

把雲端 Supabase 專案更新成和對應分支一致：migration、`api` 函式、Auth 設定（`supabase/config.toml`）。先比對差異、給使用者確認，再依序推送。背景見 `supabase/README.md`「更新雲端專案」；本檔只描述步驟，兩者不一致時以 README 為準並回報。

本檔提到的 `scripts/` 在本 skill 資料夾內：Claude Code 是 `.claude/skills/cloud-update/scripts/`，Codex 是 `.agents/skills/cloud-update/scripts/`。

## 對象

| 參數          | 專案     | Project ref            | 部署來源     |
| ------------- | -------- | ---------------------- | ------------ |
| `dev`（預設） | dev 專案 | `xxvzvihyaqmjwamtwdwa` | `origin/dev` |

- 驗證用專案（verify）放的是還沒合併的 PR，不用這個 skill，改用 `pr-local-test`。
- 之後有正式專案時，在上表加一列（部署來源為 `origin/main`），並在 `supabase/config.toml` 加對應的 `[remotes.<名稱>]`。

## 為什麼要照這個流程

- **只從乾淨的 `origin/<分支>` 部署。** 在自己的工作資料夾執行 `functions deploy` 或 `config push`，會把還沒合併的修改推上共用專案，或是反過來用舊的程式蓋掉別人的版本。
- **三樣東西要一起看。** 合併了有 migration 的 PR 卻沒有 `db push`，`test:db` 和前端都會出現「找不到函式」；改了 `supabase/functions` 或 `src/types` 卻沒有重新部署，API 還是舊的。
- **雲端可能比分支還新。** 還沒合併的 PR 有時會為了測試先推到 dev 專案（例如寄信設定）。照分支推送會把它們拿掉，所以要先看「推送後雲端會失去什麼」。
- **寄信密碼不能被推成空的。** `config.toml` 的 SMTP 密碼寫成 `env(RESEND_API_KEY)`，執行 `config push` 時沒有這個環境變數，密碼會被清空，雲端從此寄不出信，而且 `config diff` 看不出密碼的差異。所以 Auth 設定一律經由 `scripts/push-config.mjs` 推送，它找不到金鑰就不推。

## 步驟

### 0. 檢查工具

- `npx supabase --version` 有結果，而且已登入（`npx supabase projects list` 不報錯）。沒登入就停下，請使用者執行 `npx supabase login`。
- `gh auth status` 已登入。沒登入可以繼續，但第 2 步「還開著的後端 PR」那一項要告訴使用者沒檢查。
- 指令都在 repo 根目錄執行（要用這裡 `node_modules` 裡的 supabase CLI）。

### 1. 準備部署來源

```bash
git fetch origin
git worktree add --detach <暫存資料夾>/deploy-src origin/dev
```

`<暫存資料夾>` 用 session 的 scratchpad。已經存在時先 `git worktree remove --force <暫存資料夾>/deploy-src` 再建立。之後所有 supabase 指令都加 `--workdir <暫存資料夾>/deploy-src`，讀的是這份乾淨的檔案。

### 2. 比對差異（只讀）

```bash
node scripts/cloud-status.mjs xxvzvihyaqmjwamtwdwa <暫存資料夾>/deploy-src
```

輸出欄位的意思寫在腳本開頭的註解。整理成一張表給使用者看，每一列寫「雲端現在怎樣 → 推送後會怎樣」，用使用者看得懂的話，不要貼 JSON：

| 項目      | 依據                                              | 要做的事           |
| --------- | ------------------------------------------------- | ------------------ |
| 資料庫    | `migrations.pending` 不是空的                     | `db push`          |
| api 函式  | `functionApi.changesSince` 不是空的，或沒有部署過 | `functions deploy` |
| Auth 設定 | `config.changes` 不是空的                         | `config push`      |

三項都沒有差異時，告訴使用者「雲端已經是最新的」，跳到第 6 步清理。

### 3. 先停下來確認的情況

有下面任何一項時，**不要推送那一項**，把狀況說清楚，等使用者決定：

- `migrations.remoteOnly` 不是空的：雲端有分支裡沒有的 migration。可能是有人從沒合併的分支推上去的。`db push` 不會刪掉它們，但表示 dev 專案已經和分支不一致，要先找出來源（`git log --all -- 'supabase/migrations/<版本>*'`、問組員）。
- `config.changes` 裡有 `removesFromCloud: true`：推送後雲端會失去這個值。列出每一項的雲端值和分支的值，問使用者：
  - 這是還沒合併的 PR 先推上去的 → 建議等那個 PR 合併後再推 Auth 設定，這次只推其他項目。
  - 雲端是被手動改錯的 → 照分支推送。
- `openBackendPrs` 不是空的：列出 PR 編號、標題和改到的部分，提醒推送可能蓋掉它們放在雲端測試的版本。`functionApi` 沒有辦法看出雲端函式是不是某個 PR 的版本，所以有改到 `supabase/functions` 或 `src/types` 的 PR 時，問使用者那個 PR 有沒有部署到 dev 專案測試。還沒推上 GitHub 的分支查不到，一併提醒。

### 4. 推送

推送會改到大家共用的專案。把這次要做的項目列給使用者，**得到明確同意後**才執行，並照這個順序（函式和設定可能依賴新的資料表）：

1. 資料庫：

   ```bash
   npx supabase db push --remote=xxvzvihyaqmjwamtwdwa --workdir <暫存資料夾>/deploy-src --yes
   ```

2. api 函式：

   ```bash
   npx supabase functions deploy api --use-api --remote=xxvzvihyaqmjwamtwdwa --workdir <暫存資料夾>/deploy-src --yes
   ```

   `supabase/functions/` 下有 `api`、`_shared` 以外的資料夾時，它們也是函式，同樣部署（資料夾名稱換掉 `api`）。

3. Auth 設定：一律用 `push-config.mjs` 推送，不要直接執行 `npx supabase config push`。設定用到 `env(RESEND_API_KEY)` 時，腳本會依序從這個 shell 的環境變數、目前 checkout 的 `.env.cloud.local`、主要 checkout 的 `.env.cloud.local` 讀金鑰；金鑰只放進子程序的環境變數，不會出現在指令列或輸出。找不到金鑰、或金鑰不是 `re_` 開頭時，腳本不推送並結束碼 1。

   先只檢查金鑰：

   ```bash
   node scripts/push-config.mjs xxvzvihyaqmjwamtwdwa <暫存資料夾>/deploy-src --check
   ```

   - 結束碼 0：推送

     ```bash
     node scripts/push-config.mjs xxvzvihyaqmjwamtwdwa <暫存資料夾>/deploy-src --yes
     ```

   - 結束碼 1：把腳本的訊息轉告使用者，請他在主要 checkout 的根目錄建立 `.env.cloud.local`（可以複製 `.env.cloud.example`），寫一行 `RESEND_API_KEY=<從 Resend 複製的金鑰>`，完成後告訴你，再從 `--check` 重來。**不要請使用者把金鑰貼給你，也不要自己建立或讀出這個檔案的內容。**

任何一步失敗就停下，回報錯誤原文，不要繼續後面的步驟，也不要改用其他參數重試。

### 5. 確認結果

- 再跑一次第 2 步的腳本：推送過的項目都應該沒有差異（使用者決定保留的 `removesFromCloud` 項目除外）。
- 有部署函式時，執行 `npm run smoke:api`（需要另一個視窗開著 `npm run dev`）。沒辦法跑時告訴使用者沒有驗證。
- `config.toml` 不管的設定不會被這個流程更新，有相關改動時提醒使用者到後台確認，例如 **Authentication → Rate Limits** 的 IP 轉送。

### 6. 清理與回報

```bash
git worktree remove --force <暫存資料夾>/deploy-src
```

回報：部署來源的提交、每一項推了什麼（或為什麼沒推）、驗證結果。這次推的 migration 或函式來自剛合併的 PR 時，README 要求在那個 PR 留言說明已推送：草擬留言內容給使用者看，同意後才用 `gh pr comment` 貼出。

## 注意

- 不要從目前的工作資料夾推送，一律用第 1 步的乾淨部署來源。
- 不要印出 `.env*.local`（包括 `.env.cloud.local`）的內容或任何金鑰。
- 不要執行 `db reset`：這個流程不重設雲端資料庫。
