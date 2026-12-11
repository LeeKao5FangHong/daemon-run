---
name: pr-local-test
description: 'Pull a GitHub PR of this project and run it locally against the right Supabase backend (dev project, the shared verify project, or a local Docker stack), then log in with a test account. Use when the user asks to pull, check out, run, preview, or test a PR locally, especially one that changes supabase/migrations, supabase/functions, or src/types.'
argument-hint: '[PR 編號]'
---

把 PR 拉到本機，依 PR 改了什麼選對後端，啟動前端並用測試帳號登入。後端背景見 `supabase/README.md`；本檔只描述步驟，兩者不一致時以 README 為準並回報。

本檔提到的 `scripts/` 在本 skill 資料夾內：Claude Code 是 `.claude/skills/pr-local-test/scripts/`，Codex 是 `.agents/skills/pr-local-test/scripts/`。第 0 步會把它們複製到暫存資料夾，之後的 `node scripts/...` 都指那份複本。

## 為什麼不能直接拉下來跑

- `npm run dev` 預設轉到 **dev 專案**，只有已合併的 migration 與 `api` 函式；PR 的新資料表、新 API 都不存在。
- **verify 專案只有一個**，大家共用。上面有別人還沒合併的 migration 時 `db push` 會失敗，`db reset` 會清掉別人的東西；`api` 函式也只有一支，部署會蓋掉別人的版本。
- 新 worktree 沒有 `.env*.local`，也沒有 `supabase link` 的紀錄。
- 前端還沒有登入頁，要用 API 登入；verify 重設後帳號也會不見。

## 步驟

### 0. 檢查工具與環境

先把本 skill 的 `scripts/` 複製到暫存資料夾，之後都從那裡執行：切到比較舊的 PR 分支時，repo 裡可能還沒有這些檔案。

```bash
node <暫存資料夾>/preflight.mjs
```

輸出每一項的 `need`（哪條路線需要）與 `status`：

| `status`   | 處理                                                            |
| ---------- | --------------------------------------------------------------- |
| `ok`       | 不用處理                                                        |
| `copyable` | 在第 2 步從主要 checkout 複製                                   |
| `pending`  | 第 1 步 `npm install` 之後再執行一次 `preflight.mjs`            |
| `missing`  | 依下面的規則停下來或記下來，把 `detail` 與 `fix` 原文告訴使用者 |

- `need: all` 有 `missing`（結束碼 1）：**立刻停下**，列出缺少的項目與修正方法，等使用者處理完再從頭開始。不要自行安裝工具、登入 CLI 或建立環境檔。
- `dev`、`verify`、`localdb` 的 `missing` 先記下來，在第 4 步選好路線後再判斷：選到的路線缺東西就停下回報；`localdb` 缺 Docker 只代表不能走本機路線。
- 瀏覽器工具（Claude 的內建瀏覽器或 Claude in Chrome）都不能用時，不必停下：照常啟動，在第 7 步請使用者自己登入。

### 1. 拉 PR

- 工作目錄有未提交的修改時先停下來問，不要用 `git stash`。
- 第一次：`git fetch origin pull/<N>/head:pr-<N>`，再 `git checkout pr-<N>`。
- 已經拉過：`git fetch origin pull/<N>/head`，再 `git merge --ff-only FETCH_HEAD`；不能 fast-forward（作者 force push 過）時先問。
- 一律 `git fetch origin`，後面要比對 `origin/dev`。
- `package-lock.json` 有變或沒有 `node_modules` 時執行 `npm install`。第 0 步有 `pending` 項目時，安裝完再執行一次 `preflight.mjs`，照第 0 步的規則處理新的結果。

### 2. 準備環境檔（worktree 才需要）

`git worktree list --porcelain` 第一個 `worktree` 是主要 checkout。主要 checkout 有、這裡沒有的 `.env.local`、`.env.development.local`、`.env.test.local`、`.env.verify.local` 複製過來。不要印出檔案內容，裡面有 service role key。

### 3. 判斷 PR 的改動

```bash
git diff --name-only origin/dev...HEAD
```

- **migration**：`supabase/migrations/` 有變動
- **函式**：`supabase/functions/` 或 `src/types/` 有變動（`api` 函式會匯入 `src/types/`）
- **Auth 設定**：`supabase/config.toml` 有變動
- **種子資料**：`supabase/seed.sql` 有變動。`db push` 不會套用 seed，只有 `db reset` 會
- **新函式**：`supabase/functions/` 下多了 `api`、`_shared` 以外的資料夾。之後部署、啟動都要包含它
- **新環境變數**：函式新增了讀取的環境變數。用 `git diff origin/dev...HEAD -- supabase/functions` 找新增的 `env.get(`，和 `supabase/functions/api/deps.ts` 原有的比對。有的話停下來問使用者值要填什麼（多半是 API key），不要自己編
- **寄信流程**：PR 要測註冊、重寄驗證信、重設密碼等會寄信的功能

### 4. 選路線

| PR 的改動               | 路線                                                           |
| ----------------------- | -------------------------------------------------------------- |
| 都沒有（只有前端）      | **dev**：直接 `npm run dev`                                    |
| 有函式、沒有 migration  | **verify**：部署函式，不動資料庫                               |
| 有 migration 或種子資料 | 先跑 `node scripts/verify-occupancy.mjs`，依結果決定（見下表） |
| 要測寄信流程            | 第 0 步的 `docker` 是 `ok` 就走 **本機**（見下方說明）         |

寄信：verify 用 Supabase 內建的寄信服務，只寄給 organization 成員、每小時有上限，`@example.com` 的測試帳號收不到。本機的信都會進 Mailpit（`http://127.0.0.1:54324`），可以直接看內容。沒有 Docker 時照常走 verify，並告訴使用者寄信的部分要用自己的信箱測。

`verify-occupancy.mjs` 輸出 `pending`（這個 PR 有、verify 還沒有）、`changed`（verify 套用過、但內容和這個 PR 的檔案不同：作者推上 verify 後又改了同一支 migration）、`foreign`（verify 有、這個 PR 沒有，各自標 `status`）、`behindDev`（`dev` 有、這個 PR 還沒有）。

| `foreign` 的狀況            | 做法                                                                                                                                                                                                                                |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 空的                        | **verify**：`db push`；`changed` 不是空的或改了種子資料時改用 `db reset`（`db push` 會略過它們）                                                                                                                                    |
| 全部是 `merged` 或 `closed` | **verify**：`db reset`，不必問（沒人在用）；告訴使用者重設了                                                                                                                                                                        |
| 有 `open` 或 `unknown`      | 別人可能正在用 verify，不要動。第 0 步的 `docker` 是 `ok` 就走 **本機**；沒有 Docker 就列出那些 PR（編號、標題、作者），請使用者選「仍然重設 verify」或「先停下」。使用者選重設時，事後在對方 PR 留言說明 verify 被重設、請他重新推 |

`changed` 只看得出內容不同，看不出誰的版本比較新；照上表重設 verify 或走本機，不要用 `migration repair` 修改紀錄。

`behindDev` 不是空的時，告訴使用者 PR 落後 `dev`，測到的資料表和合併後不同；問要不要先在本機 `git merge origin/dev`（不推）再測。

### 5a. 路線 dev

```bash
npm run dev
```

測試帳號的環境檔用 `.env.test.local`。

### 5b. 路線 verify（project ref `qsccqyhvgoxvnzhtsonk`）

所有指令都明確寫 `--remote=qsccqyhvgoxvnzhtsonk`，避免動到 dev 專案。CLI 在 agent 模式需要 `--yes`；使用者要求測這個 PR 就代表同意更新 verify。出現 `ProjectRefNotLinkedError` 時先 `npx supabase link --project-ref qsccqyhvgoxvnzhtsonk`。

1. 資料庫（有 migration 時）：
   - `npx supabase db push --remote=qsccqyhvgoxvnzhtsonk --yes`
   - 或依上表重設：`npx supabase db reset --remote=qsccqyhvgoxvnzhtsonk --yes`（會清空資料與帳號，並套用 `seed.sql`）
2. 新環境變數：使用者給了值之後才 `npx supabase secrets set <名稱>=<值> --remote=qsccqyhvgoxvnzhtsonk --yes`。不要把值寫進回覆或任何進版控的檔案。`secrets set` 會對 verify 上所有函式生效，測完不必移除。
3. 函式：`npx supabase functions deploy api --use-api --remote=qsccqyhvgoxvnzhtsonk --yes`；有新函式時把 `api` 換成它的資料夾名稱再部署一次。
4. Auth 設定有變時：先 `npx supabase config diff --remote=qsccqyhvgoxvnzhtsonk` 給使用者看，同意後才 `config push`。
5. `.env.verify.local` 沒有 `API_PROXY_TARGET` 時加上一行 `API_PROXY_TARGET=https://qsccqyhvgoxvnzhtsonk.supabase.co`。
6. 啟動：`npm run dev -- --mode verify`。`--mode verify` 只讀 `.env.verify.local`（與 `.env`、`.env.local`），不必修改其他環境檔，測完也不用改回來。

### 5c. 路線本機（Docker）

2026-12-10 在 Windows、Docker 29.9、Supabase CLI 3.2.0 實測可行：migration（含 pg_cron）、`api` 函式匯入 `src/types/`、登入、讀寫資料都正常。

1. 啟動（第一次會下載 image；Postgres 約 1～1.5 GB，加上其他服務約再 1～2 GB）：

   ```bash
   npx supabase start -x studio,logflare,vector,imgproxy,realtime,supavisor
   ```

   - 出現 `ImagePrepullError` 且提到某個 image 版本 `not found`：`supabase link` 會把雲端專案的版本寫進 `supabase/.temp/<服務>-version`（例如 `rest-version`），本機可能沒有對應的 image。把那個檔案移到別處再執行一次，CLI 會改用內建版本；下次 `supabase link` 會重新產生。
   - 已經在執行（例如測過別的 PR）：`npx supabase db reset`（不加 `--remote`，只動本機），改套用這個 PR 的 migration。所有 worktree 共用同一組容器（`project_id` 相同）。

2. 函式（在背景執行，改程式會自動重新載入）：

   ```bash
   npx supabase functions serve api
   ```

   - 有新函式時拿掉 `api`，改成 `npx supabase functions serve`，啟動所有函式。
   - 有新環境變數時，把使用者給的值寫進 `supabase/functions/.env.local`（已在 `supabase/.gitignore`；不要用 `.env`，它沒被忽略），重新啟動時加上 `--env-file supabase/functions/.env.local`。

   確認：`curl http://127.0.0.1:54321/functions/v1/api/v1/openapi.json` 回傳 200。

3. 由 `npx supabase status -o json` 產生 `.env.localdb.local`（`*.local` 不進版控）：

   ```
   API_PROXY_TARGET=<API_URL>
   SUPABASE_URL=<API_URL>
   SUPABASE_ANON_KEY=<ANON_KEY>
   SUPABASE_SERVICE_ROLE_KEY=<SERVICE_ROLE_KEY>
   ```

4. 啟動：`npm run dev -- --mode localdb`。
5. 也可以對本機跑資料庫測試：`npm run test:db -- --mode localdb`。

### 6. 登入

1. 確保有測試帳號（帳號還能登入就重用，不能就建立新的，含 `profiles` 資料）：

   ```bash
   node scripts/ensure-test-user.mjs <環境檔> .test-user.<路線>.local
   ```

   環境檔：dev 用 `.env.test.local`，verify 用 `.env.verify.local`，本機用 `.env.localdb.local`。輸出 JSON 含帳密；不要在回覆中重複密碼。

2. 前端還沒有登入頁時，在瀏覽器頁面裡執行：

   ```js
   await fetch('/api/v1/auth/login', {
     method: 'POST',
     headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'daemon-run' },
     body: JSON.stringify({ email, password }),
   });
   ```

   回傳 200 就會設好 `dr_access`、`dr_refresh` Cookie（30 天）。已有登入頁時改走登入頁。

   注意登入狀態的範圍：
   - **只在執行登入的那個瀏覽器**：Cookie 存在你操作的瀏覽器裡（例如 Claude 的內建瀏覽器窗格）。使用者自己的 Chrome 或其他瀏覽器不會共用，打開 `localhost:5173` 仍是未登入。
   - **換後端要重新登入**：Cookie 綁在 `localhost`，dev、verify、本機共用同一組。換了路線，舊 token 在新後端無效，API 會回 401；用該路線的帳密檔重新登入。登入前可先 `fetch('/api/v1/auth/session')`，回 200 就不用重登。

3. 從 `src/app/router.tsx` 找出 PR 改到的功能對應的頁面並打開，確認畫面與 API 回應（瀏覽器的網路紀錄沒有 4xx／5xx）。

Vite 第一次啟動或 `package-lock.json` 改過時會重新打包依賴，頁面可能先是空白或連不上；等 `curl http://localhost:5173/` 回 200 再開。

### 7. 結束時回報

- 走了哪條路線、為什麼。
- verify 被 push、重設或部署時明確說出來；重設時列出被清掉的 migration 來源。
- 設定了哪些環境變數（只寫名稱，不寫值）、部署了哪些函式。
- 寄信流程沒辦法在 verify 用測試帳號測時說出來；本機路線告訴使用者 Mailpit 的網址。
- `behindDev` 不是空的時再提醒一次。
- 登入狀態只在你操作的瀏覽器裡，回報時說清楚是哪一個，不要只寫「已登入」。告訴使用者：
  - 帳密檔位置：`.test-user.<路線>.local`（不要在回覆裡寫出密碼）。
  - 在自己的瀏覽器登入：開 `http://localhost:5173/api-docs/index.html`，用 `POST /auth/login` 送出帳密；或在 `localhost:5173` 頁面的 DevTools Console 貼上第 6 步的 `fetch`。
  - 之後換路線（例如從 verify 換回 dev）要重新登入。
- 本機路線：容器會一直執行，不用時 `npx supabase stop`；要釋放空間再 `docker image prune`。
