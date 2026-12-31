# 後端（Supabase）

資料表、權限、資料庫函式與 `/api/v1` 的 Edge Function 都在這個資料夾。設計理由見 `docs/spectra/changes/archive/2026-12-07-21-supabase-schema/design.md`，已實作的行為見 `docs/spectra/specs/`（`api-gateway`、`api-endpoints`、`auth-api`、`data-schema`）。

日常開發不需要 Docker，所有人連同一組雲端專案；有 Docker 的人可以選用本機 Supabase（見「在本機測試 PR」）。Supabase CLI 已固定為 devDependency，指令一律用 `npx supabase`。

## 兩個雲端專案

| 專案                        | Project ref            | 用途                                                          |
| --------------------------- | ---------------------- | ------------------------------------------------------------- |
| daemon run（dev）           | `xxvzvihyaqmjwamtwdwa` | 日常開發與 `npm run test:db`。只放已合併進 `dev` 的 migration |
| daemon run verify（驗證用） | `qsccqyhvgoxvnzhtsonk` | 測試還沒合併的 migration；可以隨時重設，不放重要資料          |

`supabase/config.toml` 連結的是驗證用專案，所以 `npx supabase db push --remote` 這類不指定 ref 的指令只會動到驗證用專案。

## 第一次設定

1. `npm install`
2. 登入 CLI：`npx supabase login`
3. 連結驗證用專案：`npx supabase link --project-ref qsccqyhvgoxvnzhtsonk`
4. 開發轉發：把 `.env.example` 複製成 `.env.local`，填 `API_PROXY_TARGET=https://xxvzvihyaqmjwamtwdwa.supabase.co`（dev 專案的網址，不是金鑰）。`npm run dev` 會把 `/api/` 轉到這個專案的 `api` 函式。前端不需要任何 Supabase 金鑰。
5. 測試金鑰：把 `.env.test.example` 複製成 `.env.test.local`，填入 dev 專案的 URL、anon key 與 service_role key（後台 **Project Settings → API Keys**）。
   要對驗證用專案跑測試時，另外複製一份 `.env.verify.local`，填驗證用專案的值。

`*.local` 都不進版控。service_role key 能略過所有權限，只放在自己的電腦，組員之間用密碼管理工具分享，不貼在 issue、PR 或聊天室。

## 測試

| 指令                               | 內容                                                             | 需要                             |
| ---------------------------------- | ---------------------------------------------------------------- | -------------------------------- |
| `npm run test`                     | 前端測試與 `supabase/functions/_shared` 的純計算模組，不連資料庫 | 無                               |
| `npm run test:db`                  | `supabase/tests/`：權限、資料庫函式、端點，連 dev 專案           | `.env.test.local`                |
| `npm run test:db -- --mode verify` | 同上，改連驗證用專案                                             | `.env.verify.local`              |
| `npm run smoke:api`                | 部署後經由 Vite proxy 走一次註冊、登入、新增、列表、登出         | `npm run dev`、`.env.test.local` |

每個測試自己建立隨機 email 的測試帳號，結束時刪除；刪除帳號會連帶刪除該帳號的資料。API 測試在 Node 直接呼叫 `api` 函式的 Hono app（`app.request()`），與部署後走同一段程式，不必先部署。會寄信的操作（註冊驗證信、重寄、忘記密碼驗證碼）在測試中換成記錄呼叫：用 admin API 的 `generateLink` 取得 token 與驗證碼，不寄出真的信（`supabase/tests/helpers/api.ts` 的 `sentMail`）。

注意：Supabase Auth 依 IP 限制登入次數（實測連續約 35 次後回傳 429）。`.env.test.local` 沒有 `AUTH_SECRET_KEY` 時，`test:db` 一次跑完全部檔案可能碰到，API 會回傳 `rate_limited`；設定方式見「Auth 頻率限制與 secret key」。

## 修改資料表（migration）

1. 在功能分支新增 migration：`npx supabase migration new <英文描述>`，寫在 `supabase/migrations/`。
2. 推到驗證用專案並測試：

   ```bash
   npx supabase db push --remote --yes
   npm run test:db -- --mode verify
   ```

   要確認能從頭建立時，重設驗證用專案（會清空資料）：`npx supabase db reset --remote --yes`

3. PR 合併進 `dev` 後，workflow 會自動推到 dev 專案；合併的人確認 workflow 成功（見「更新雲端專案」）。

已推到 dev 專案的 migration 不要再修改，要改就新增一個 migration。

注意：Supabase 預設會把 public schema 新函式的執行權限給 anon 與 authenticated。只給後台用的函式要明確 `revoke ... from public, anon, authenticated`。

## 在本機測試 PR

`npm run dev` 預設轉到 dev 專案，只有已合併的 migration 與函式。PR 有改後端時，依改動選後端（Claude Code：`/pr-local-test <PR 編號>`；Codex：`$pr-local-test`，會照下表自動處理）：

| PR 的改動                                             | 後端                            | 前端啟動                        |
| ----------------------------------------------------- | ------------------------------- | ------------------------------- |
| 只有前端                                              | dev 專案                        | `npm run dev`                   |
| `supabase/functions/` 或 `src/types/`，沒有 migration | verify：部署 `api`              | `npm run dev -- --mode verify`  |
| 有 migration，verify 上沒有別人未合併的 migration     | verify：`db push` 或 `db reset` | `npm run dev -- --mode verify`  |
| 有 migration，verify 上有別人未合併的 PR 的 migration | 本機 Supabase（需要 Docker）    | `npm run dev -- --mode localdb` |

- `--mode verify` 讀 `.env.verify.local`，裡面加一行 `API_PROXY_TARGET=https://qsccqyhvgoxvnzhtsonk.supabase.co`；`--mode localdb` 讀 `.env.localdb.local`。切換後端不必改 `.env.local`。
- verify 只有一個：重設前先確認上面多出來的 migration 都已合併或所屬 PR 已關閉；重設了別人還在用的 verify 時，到對方 PR 留言。
- 本機 Supabase：`npx supabase start -x studio,logflare,vector,imgproxy,realtime,supavisor`，再 `npx supabase functions serve api`。第一次要下載數 GB 的 image；`supabase/.temp/rest-version` 等檔案指定的版本找不到 image 時，移走該檔案改用 CLI 內建版本。不用時 `npx supabase stop`。

## 本機測試綠界付款

綠界的付款結果通知只送到 80／443 port 的公開網址，`localhost` 收不到。本機測試時用 Cloudflare 的 quick tunnel（`cloudflared`，不需要帳號）把前端開發伺服器開成公開的 HTTPS 網址；綠界的通知經 Vite 的 `/api` 轉發到本機 Supabase 的 `api` 函式。

```
瀏覽器 / 綠界 → https://<隨機>.trycloudflare.com → cloudflared → Vite (5173) ─┬─ 前端
                                                                            └─ /api → 本機 Supabase
```

1. 啟動本機 Supabase（上一節），並照上一節產生 `.env.localdb.local`。
2. 前端：`npm run dev -- --mode localdb --host`。`vite.config.ts` 已允許 `.trycloudflare.com` 的請求。`--host` 讓 Docker 容器連得到（直接安裝 `cloudflared` 時不用加）；它也會讓同一個區網的電腦連得到，只在測試時用。
3. 開 tunnel，兩種方式擇一，輸出中會印出 `https://<隨機>.trycloudflare.com`：
   - 直接安裝：`winget install --id Cloudflare.cloudflared`，再執行 `cloudflared tunnel --url http://localhost:5173`
   - Docker：`docker run -d --name ecpay-tunnel cloudflare/cloudflared:2026.12.2 tunnel --no-autoupdate --url http://host.docker.internal:5173`，網址用 `docker logs ecpay-tunnel` 查。容器裡的 `localhost` 是容器自己，所以改連 `host.docker.internal`
4. 函式的環境變數：把 `supabase/functions/.env.local.example` 複製成 `supabase/functions/.env.local`，`APP_URL` 填 tunnel 網址、`ECPAY_CALLBACK_BASE_URL` 填 tunnel 網址加 `/api`；綠界的測試特店已預填。
5. 函式：`npx supabase functions serve api --env-file supabase/functions/.env.local`。
6. 從 tunnel 網址（不是 `localhost:5173`）開前端並登入，否則從綠界回來時是另一個網域，沒有登入 Cookie。

- quick tunnel 每次啟動網址都不同：要改 `supabase/functions/.env.local` 的兩個網址並重啟函式。
- tunnel 開著時，拿到網址的人都能連到你的開發伺服器：測完關掉（`docker rm -f ecpay-tunnel` 或在終端機按 Ctrl+C）。
- 綠界測試後台 <https://vendor-stage.ecpay.com.tw>（帳號、密碼見範例檔註解）可查訂單、模擬付款（一般訂單查詢 → 全方位金流訂單）；測試信用卡 `4311-9522-2222-2222`，3D 驗證簡訊碼固定為 `1234`。

## 更新雲端專案

PR 合併進 `dev` 後，GitHub Actions 的 **Deploy dev**（`.github/workflows/deploy-dev.yml`）自動把 dev 專案更新成和 `dev` 一致。不要從自己的工作資料夾手動推送。

- **什麼時候跑**：push 到 `dev`，而且改到 `supabase/migrations`、`supabase/functions`、`supabase/templates`、`supabase/config.toml` 或 `src/types`。同一時間只跑一次，後來的會排隊。
- **做什麼**：先做完只讀的檢查（`config diff`、寄信金鑰、要套用的 migration），全部通過才依序 `db push`、`config push`（有差異時才推）、`functions deploy api --use-api`。任何一步失敗就停，後面的步驟不執行。
- **合併後**：到 GitHub 的 **Actions → Deploy dev** 確認這次合併的 run 成功。有改到函式時，可以再跑 `npm run smoke:api` 確認。

### 還沒合併的 PR 不推到 dev 專案

dev 專案只放已合併進 `dev` 的東西。PR 要在雲端測試 migration、函式或 Auth 設定時，推到驗證用專案（見「在本機測試 PR」）。有人先把設定推到 dev 專案時，雲端就比 `dev` 新，照 `dev` 推送會把它拿掉（例如寄信設定被清掉）。

所以 workflow 推送 Auth 設定前會檢查：`config diff` 的每一項差異，如果雲端的值和**上一次成功部署的** `config.toml` 也不一樣，代表有人在 workflow 以外改過雲端，workflow 停下來、什麼都不推。只有這次合併改到的設定項目才會推送。沒有成功部署過的紀錄時，任何差異都會停。

### 寄信金鑰與 Google 登入密鑰

`[remotes.dev.auth.external.google]` 的密鑰同理寫成 `env(SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET)`，推送時要有這個值；`push-config.mjs` 與 workflow 都會在缺值時停止。本機 `supabase start` 不會讀 `[remotes.dev]`，不需要這個值。

`config.toml` 的 SMTP 密碼寫成 `env(RESEND_API_KEY)` 時，`config push` 要有這個值，否則會把雲端的寄信密碼清空，而且 `config diff` 看不出密碼的差異（API 會遮蔽憑證）。workflow 在 `config.toml` 用到它、卻沒有設定 secret 時會停下來。

### 需要的 GitHub secrets

在 **Settings → Secrets and variables → Actions → Repository secrets** 設定，不進版控、不貼在 issue 或 PR：

| Secret                                 | 內容                                                              | 什麼時候需要                                                                                            |
| -------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `SUPABASE_ACCESS_TOKEN`                | Supabase 帳號的 access token（能管理 dev 專案）                   | 一開始                                                                                                  |
| `RESEND_API_KEY`                       | Resend 的 API key（`re_` 開頭），與雲端寄信用同一把               | `config.toml` 用到 `env(RESEND_API_KEY)` 前                                                             |
| `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` | Google Cloud 的 OAuth 用戶端密鑰，與 dev 專案 Google 登入用同一把 | `config.toml` 用到 `env(SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET)` 前（缺了 workflow 會停止，不會清空密鑰） |

### workflow 失敗時

1. 在 Actions 打開失敗的 run，看停在哪一步、錯誤訊息是什麼。`config diff` 會列出預期外的項目和雲端、設定兩邊的值。
2. 依原因處理：
   - 預期外的設定差異：找出是誰為了什麼推上去的。那是還沒合併的 PR，就等它合併，或請對方把 dev 專案改回來；是該保留的設定，就改進 `config.toml` 走 PR。
   - 缺 secret：照上表設定。
   - migration 或部署錯誤：修正後走 PR。已推到 dev 專案的 migration 不要修改，新增一個 migration。
3. 修好後在 **Actions → Deploy dev → Run workflow** 重跑（分支選 `dev`）。要指定比對基準時填 `baseline`（提交 SHA）。
4. 需要手動推送時（例如 workflow 不能用），用 skill 處理（Claude Code：`/cloud-update`；Codex：`$cloud-update`）：它從乾淨的 `origin/dev` 比對差異、經確認後再推送，並處理寄信金鑰。

失敗的 run 有一部分已經推上去時（例如 `db push` 成功、函式部署失敗），雲端會暫時不一致，要盡快處理。

### 手動推送

不用 skill、自己下指令時，先從乾淨的 `origin/dev` 建立暫存 checkout 並看差異，再在 repo 根目錄執行推送指令，加上 `--workdir <暫存資料夾>`，不要從自己的工作資料夾推：

```bash
git fetch origin dev
git worktree add --detach <暫存資料夾> origin/dev
node .claude/skills/cloud-update/scripts/cloud-status.mjs xxvzvihyaqmjwamtwdwa <暫存資料夾>
```

```bash
npx supabase db push --remote=xxvzvihyaqmjwamtwdwa --workdir <暫存資料夾>
npx supabase functions deploy api --use-api --remote=xxvzvihyaqmjwamtwdwa --workdir <暫存資料夾>
npx supabase config diff --remote=xxvzvihyaqmjwamtwdwa --workdir <暫存資料夾>
node .claude/skills/cloud-update/scripts/push-config.mjs xxvzvihyaqmjwamtwdwa <暫存資料夾>
```

Auth 設定一律用 `push-config.mjs` 推送，不要直接 `config push`：`config.toml` 的寄信密碼寫成 `env(RESEND_API_KEY)`，推送時沒有這個環境變數就會把密碼清空，而且 `config diff` 看不出來。腳本會從 repo 根目錄的 `.env.cloud.local` 讀金鑰（複製 `.env.cloud.example` 後填入；worktree 裡沒有時讀主要 checkout 的），找不到就不推送。金鑰只放進子程序的環境變數，不會出現在指令列或輸出。

## 部署 Edge Function

只有一支 `api` 函式，提供全部 `/api/v1` 路由。部署到 dev 專案見「更新雲端專案」；部署到驗證用專案時：

```bash
npx supabase functions deploy api --use-api --remote=qsccqyhvgoxvnzhtsonk --yes
```

部署後執行 `npm run smoke:api` 確認。`supabase/config.toml` 的 `[functions.api] verify_jwt = false`：登入前的請求沒有 JWT，登入檢查由函式自己做。

函式資料夾：`index.ts`（只負責 `Deno.serve`）、`app.ts`（Hono app）、`routes/`（每條路由的定義與 OpenAPI 說明）、`services/`（處理邏輯）、`deno.json`（套件版本，與 `package.json` 相同）。函式可以匯入 `src/types/`；被匯入的檔案不能用 Vite 專屬語法或瀏覽器 API，檔案之間的 import 要寫 `.ts` 副檔名。

## Auth 設定

`supabase/config.toml` 是雲端 Auth 設定的唯一來源：要改設定時改這個檔案、走 PR，合併後由 workflow 推到 dev 專案（見「更新雲端專案」）。在驗證用專案測試時，推送前一定先看差異，只應該出現這次要改的項目：

```bash
npx supabase config diff --remote
node .claude/skills/cloud-update/scripts/push-config.mjs qsccqyhvgoxvnzhtsonk .
```

`config diff` 不加 `=<ref>` 時是驗證用專案。推送一律用 `push-config.mjs`，不要直接 `config push`：寄信密碼寫成 `env(RESEND_API_KEY)`，沒有這個環境變數時會把雲端的寄信密碼清空（見「手動推送」與「寄信」）。dev 專案的 `site_url` 是 `http://localhost:5173`。

註冊要先驗證信箱（`enable_confirmations = true`），忘記密碼寄 6 位數驗證碼（`otp_length = 6`），兩者都是 30 分鐘內有效（`otp_expiry = 1800`）。

### 寄信

雲端的 dev 與驗證用專案：驗證信與忘記密碼驗證碼信由 Supabase Auth 經由 Resend 的 SMTP 寄出，寄件地址 `noreply@daemon-run.app`，任何信箱都收得到。SMTP 設定寫在 `config.toml` 最後的 `[remotes.dev]`、`[remotes.verify]`（依 `project_id` 對應專案，其他設定沿用檔案前面的基本設定）；推到這兩個專案時 `config diff` 會顯示 `local_scope` 為 `remotes.dev` 或 `remotes.verify`。

本機 `npx supabase start` 只讀基本設定，沒有 SMTP，信件留在本機測試信箱 <http://localhost:54324>，不需要 Resend 金鑰，也不會寄出真的信（2026-12-15 實測：`npm run dev -- --mode localdb` 註冊後信件出現在測試信箱，連結開回 `http://localhost:5173/register/verified`）。若把 SMTP 寫進基本設定，本機沒有金鑰時註冊會回 `Error sending confirmation email`。

寄信網域 `daemon-run.app` 在 Resend 驗證，DNS 設有 SPF、DKIM，DMARC 在 `_dmarc.daemon-run.app`。Resend 免費方案每日 100 封、每月 3,000 封；`[auth.rate_limit] email_sent = 30` 限制每小時 30 封。

**Resend 金鑰**：`config.toml` 只寫 `pass = "env(RESEND_API_KEY)"`，金鑰不寫進任何會 commit 的檔案。推送時沒有這個值，雲端的寄信密碼會被清空、信寄不出去，而且 `config diff` 看不出來（密碼欄位不比對）。

- dev 專案：合併進 `dev` 後由 workflow 推送，金鑰放在 GitHub secret `RESEND_API_KEY`（見「更新雲端專案」）。
- 驗證用專案或手動推送：用 `push-config.mjs`，金鑰從 `.env.cloud.local` 讀（見「手動推送」），不要直接 `config push`。推到驗證用專案時，在 repo 根目錄執行 `node .claude/skills/cloud-update/scripts/push-config.mjs qsccqyhvgoxvnzhtsonk .`。

**信件範本**：`supabase/templates/confirmation.html`（驗證信）與 `recovery.html`（顯示 6 位數驗證碼）。驗證連結是 `{{ .RedirectTo }}/register/verified?token_hash=...`：`api` 函式把註冊或重寄請求的 `Origin` 標頭當作 `emailRedirectTo` 傳給 Supabase Auth，所以在測試站 `https://beta.daemon-run.app` 註冊就回到測試站，在本機 `npm run dev` 註冊就回到本機。允許的網址有本機、正式站 `https://daemon-run.app`、測試站與過渡期的 `https://daemon-run.vercel.app`。`Origin` 不在 `additional_redirect_urls` 內時，Supabase Auth 改用 `site_url`；Vercel 預覽部署的網址要用時，加進 `additional_redirect_urls`。

`test:db` 不寄真的信（見上方「測試」），`sentMail.verifications` 會記下傳給寄信的 `redirectTo`。

**通知信（帳號安全等，#40）**：不經 Supabase Auth，由 `api` 函式直接呼叫 Resend API 寄出（`_shared/email/sender.ts`），範本用 React Email 寫在 `_shared/email/`。需要兩個 Edge Function secret：

| Secret           | 內容                                                                     | 沒設定時                         |
| ---------------- | ------------------------------------------------------------------------ | -------------------------------- |
| `RESEND_API_KEY` | 與 SMTP 同一把 Resend 金鑰                                               | 不寄信，只在函式日誌記錄信件種類 |
| `APP_URL`        | 信中按鈕連到的前端網址，例如 `https://beta.daemon-run.app`（不能帶路徑） | 信中不放按鈕                     |

設定方式：`npx supabase secrets set RESEND_API_KEY=... APP_URL=... --project-ref <ref>`（金鑰不要留在 shell 歷史，可改用 `--env-file`）。信中按鈕不用請求的 `Origin`：帳號安全信不能讓偽造的網址出現在信裡。本機 `npx supabase start` 沒有這兩個 secret，通知信不寄；`test:db` 用 `sentEmails` 記錄。

### 通知排程

每週摘要與每週摘要信由 pg_cron 經 pg_net 呼叫 `api` 函式的內部路由（`supabase/migrations/20261223090000_schedule_notification_jobs.sql`）。帳號安全信不經排程，在操作當下直接寄出：

| 排程                           | 時間              | 呼叫                                           |
| ------------------------------ | ----------------- | ---------------------------------------------- |
| `dispatch-notification-emails` | 每 5 分鐘         | `POST /api/v1/internal/jobs/dispatch-emails`   |
| `create-weekly-summaries`      | 每小時整點        | `POST /api/v1/internal/jobs/weekly-summaries`  |
| `remind-access-key-expiry`     | 每天 01:00（UTC） | `POST /api/v1/internal/jobs/access-key-expiry` |

內部路由不列在 Swagger UI，要帶 `Authorization: Bearer <JOBS_SECRET>`。每個專案（dev、驗證用、本機）都要設定一次，否則排程照常執行但不送出請求、也不會寄信：

1. 產生一組隨機字串當 `JOBS_SECRET`（例如 `openssl rand -hex 32`），不要寫進任何會 commit 的檔案。
2. Edge Function secrets：`npx supabase secrets set --project-ref <ref> JOBS_SECRET=<值>`，再加上上面的 `RESEND_API_KEY`、`APP_URL`。有 `JOBS_SECRET` 就會開放內部路由；缺 `RESEND_API_KEY` 或 `APP_URL` 時寄件排程回 `disabled: true`、不寄也不把摘要信標成已寄出，每週摘要仍會建立 App 內通知。
3. Vault（後台 **Project Settings → Vault**，或 SQL Editor）：
   ```sql
   select vault.create_secret('https://<ref>.supabase.co/functions/v1/api/v1/internal/jobs', 'jobs_base_url');
   select vault.create_secret('<與 JOBS_SECRET 相同的值>', 'jobs_secret');
   ```
4. 確認：`select jobname, schedule from cron.job;` 看得到兩個排程；`select * from net._http_response order by created desc limit 5;` 看最近的呼叫結果。

Resend 免費方案每天 100 封與驗證信共用，每週摘要信 24 小時最多 70 封（`WEEKLY_SUMMARY_EMAIL_DAILY_LIMIT`），超過的人只收 App 內摘要，函式 log 會出現 `weekly summary email limit reached`；常出現時評估升級方案。

### 機器人驗證（Cloudflare Turnstile）

註冊、重寄驗證信、登入、申請忘記密碼驗證碼要先通過 Turnstile（NFR-AUTH-07）。`api` 函式向 Turnstile 確認前端送來的 `captchaToken`，不使用 Supabase Auth 內建的 `[auth.captcha]`（會擋到確認目前密碼與重設密碼後自動登入，見 215-abuse-protection design.md）。

| Secret                 | 內容                                                                                                                        | 沒設定時                                           |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `TURNSTILE_SECRET_KEY` | dev 專案：widget 的 secret key。verify 專案與本機：Cloudflare 測試 secret `1x0000000000000000000000000000000AA`（永遠通過） | 四個 API 一律回 `captcha_failed`，函式日誌記錄原因 |
| `TURNSTILE_HOSTNAMES`  | 選填，逗號分隔的網域，例如 `beta.daemon-run.app`；有設定時 Turnstile 回報的網域要在清單內                                   | 不檢查網域                                         |

- 設定方式同上：`npx supabase secrets set TURNSTILE_SECRET_KEY=... --project-ref <ref>`；本機寫在 `supabase/functions` 的環境檔。secret 不進 repo、不貼在 issue 或 PR。
- 前端的 site key 是公開值，寫在 `src/components/TurnstileWidget.tsx`：正式建置用 widget 的 site key，`npm run dev` 用 Cloudflare 測試 site key（只配得上測試 secret）。要在本機用真正的 widget 時，設定 `VITE_TURNSTILE_SITE_KEY` 覆寫。
- widget 的網域清單要包含前端網址（目前是 `beta.daemon-run.app`）。
- `test:db` 用不連外網的假驗證器，測試帶 `supabase/tests/helpers/api.ts` 的 `captcha`。

### 登入後 API 的頻率限制

登入後的 API 依使用者每分鐘計次（NFR-COM-13，暫定：讀取 120、一般寫入 30、GPX 匯入與 GPS 上傳 10），超過回 429 `rate_limited` 並帶 `Retry-After`。次數存在 `public.api_request_counts`（只有 service role 讀寫），由 `consume_api_quota` 計算；計次失敗時放行。`test:db` 的共用 app 把上限調高，頻率限制自己的測試在 `supabase/tests/rateLimit.test.ts`。

### Auth 頻率限制與 secret key

Supabase Auth 依 IP 限制登入、註冊等次數。登入都由 `api` 函式代發，所以要轉送使用者 IP，否則全站共用一個額度（見 design.md「Auth 頻率限制依使用者 IP 計算」）。設定步驟：

1. 後台 **Project Settings → API Keys** 建立 secret key（`sb_secret_` 開頭；舊的 `service_role` key 不能用）。
2. 雲端的 `api` 函式會自動讀 Supabase 提供的 `SUPABASE_SECRET_KEYS`，不必另外設定 secret。
3. 後台 **Authentication → Rate Limits** 開啟 **Enable IP address forwarding**。每個專案要分別開；`config.toml` 不管理這項，`config diff` 看不出來。
4. 測試也要用：在 `.env.test.local` 填 `AUTH_SECRET_KEY`。每個測試請求會用不同的 IP，一次跑完全部測試也不會被擋。

沒有設定 `AUTH_SECRET_KEY` 時，API 照常運作，只是不轉送 IP。

### Google 登入

Google 登入由 `api` 函式處理（`/api/v1/auth/google/start`、`/callback`），前端拿不到 token。流程：瀏覽器 → Google 授權 → Supabase 的 `/auth/v1/callback` → 我們網站的 `/api/v1/auth/google/callback` → 寫入登入 Cookie。每個 Supabase 專案要各設一次：

1. **Google Cloud Console**（專案 `daemon-run`）：**APIs & Services → Credentials** 建立 OAuth client（Web application）。**Authorized redirect URIs** 填 `https://<project ref>.supabase.co/auth/v1/callback`；dev、驗證、正式專案各填一個，可以共用同一個 client。
2. **OAuth consent screen**：User type 選 External。發布前是「測試中」，只有加進 **Test users** 的 Google 帳號能登入；正式上線前要按 **Publish app**。
3. **Supabase 後台 → Authentication → Sign In / Providers → Google**：開啟，填入 Client ID 與 Client Secret。**Skip nonce checks** 與 **Allow users without an email** 保持關閉。Client Secret 只貼在這裡，不放進 git、PR 或對話。
4. **轉址網址**：`additional_redirect_urls` 已寫在 `config.toml`（含 `/**` 萬用字元），由 workflow 推送，不要只在後台手動加，下次推送會被蓋掉。新增網站時改 `config.toml`。
5. **`APP_URL`**：不是必要。後端只信任 `APP_URL`、`localhost`、`daemon-run.app`、`*.daemon-run.app` 與 `*-boolenbooms-projects.vercel.app` 這幾個網站來源；新增其他網址要改 `services/googleAuth.ts` 的 `isTrustedFrontendOrigin`。

`config.toml` 沒有宣告 `[auth.external.google]`，`config diff` 會把 Google 設定列為 `remote_only`，推送不會動它。

#### 在本機測試

`supabase start` 的本機 Auth 沒有 Google 憑證，不能完整測。要連 dev 專案測，用 `supabase functions serve api --env-file <檔案>`，檔案裡放 dev 專案的網址、anon key 與 service_role key。`--env-file` 不接受 `SUPABASE_` 開頭的名稱，函式又會自動帶入本機 Auth 的 secret key，所以要在本機暫時改 `deps.ts` 讀別的名稱並略過 `SUPABASE_SECRET_KEYS`（只改在自己電腦，不要提交）。用 Chrome 測：Safari 不收 `localhost` 的 Secure Cookie。

#### 常見問題

| 現象                                                    | 原因                                                                                 |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 登入後回到登入頁並顯示「Google 登入失敗」               | 看 `api` 函式的 log：`google code exchange rejected <狀態碼>` 後面有 Supabase 的說明 |
| `Invalid API key ... owned by another Supabase project` | 函式帶的是別的專案的金鑰（例如本機 Auth 的 secret key）                              |
| 授權畫面出現「redirect_uri_mismatch」                   | Google Console 的 Authorized redirect URIs 沒填這個專案的 `/auth/v1/callback`        |
| 授權畫面出現「存取權遭拒」                              | 同意畫面還在測試中，這個 Google 帳號不在 Test users                                  |
| 授權後停在 Supabase 的錯誤頁                            | 網站網址不在 `additional_redirect_urls`（要含 `/**`）                                |

## 測試功能的開關

測試用的按鈕、頁面、網址參數與 API 只在開發與測試環境開放，正式環境看不到也用不到（NFR-COM-14）。前端、後端各有一個開關，**都是預設關閉，值為 `true` 才開**：

| 開關                     | 控制的功能                                                                                                | 設定的地方                                               |
| ------------------------ | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `VITE_ENABLE_TEST_TOOLS` | 首頁「測試」鈕、計時畫面的「測試時段」與「＋10 分鐘」鈕、元件展示頁 `/components`、GPX 重播（`?replay=`） | 部署平台的環境變數；建置時寫進程式，改了要重新部署       |
| `ENABLE_TEST_ENDPOINTS`  | 測試 API `/api/v1/test/*`（首頁「測試」鈕的部分項目會用到）                                               | Edge Function secret，用 `npx supabase secrets set` 設定 |

各環境的設定：

| 環境                        | `VITE_ENABLE_TEST_TOOLS` | `ENABLE_TEST_ENDPOINTS` |
| --------------------------- | ------------------------ | ----------------------- |
| 本機 `npm run dev`          | 不用設，一律開啟         | 看連到哪個後端          |
| beta 與 PR 預覽站（Vercel） | `true`                   | dev 專案設 `true`       |
| 正式站                      | **不可設定**             | **不可設定**            |

- 新增測試功能時，前端用 `src/lib/testTools.ts` 的 `isTestToolsEnabled` 判斷，後端把路由放在 `routes/testTools.ts`，不要另外開開關。
- 「＋10 分鐘」與 GPX 重播產生的紀錄，後端分不出是不是真的運動，所以只關後端的開關不夠。
- 正式站上線前要確認：Vercel 的環境變數依環境（Production、Preview）設定，正式站沿用同一個 Vercel 專案時，不能留著 beta 的 `true`。上線後開啟 `/components` 應顯示找不到頁面，`/api/v1/openapi.json` 裡沒有 `/api/v1/test/` 開頭的路徑。

## 前端怎麼呼叫 API

前端只呼叫同源的 `/api/v1/...`，透過 `src/lib/apiClient.ts`（見 `docs/conventions/react-patterns.md`「API 與資料取得」）。

- **文件**：`npm run dev` 後開 <http://localhost:5173/api-docs/index.html>（Swagger UI）。文件由 `/api/v1/openapi.json` 產生，和實際的驗證規則是同一份定義。
  在 Swagger UI 試打要登入的路由：先用 `POST /auth/login` 登入（瀏覽器會存 Cookie），或在 **Authorize** 填 access token。
- **型別**：請求與回應的 Zod schema 在 `src/types/api/`，前端直接使用。
- **時間**：時間點一律 epoch 毫秒（UTC）；日期是使用者時區的 `YYYY-MM-DD`。
- **註冊**：`POST /auth/signup`（第一步，寄驗證信）→ 使用者點信中連結 → 前端 `/register/verified?token_hash=...` 呼叫 `POST /auth/email/verify`（登入）→ `POST /me/profile`（建立角色）。目前使用者的 `hasProfile` 為 false 時要導向建立角色。
- **登入**：`POST /auth/login` 成功後，API 設定 `dr_access`、`dr_refresh` 兩個 HttpOnly Cookie，最後一次使用後 30 天內有效，過期時 API 自動換新；前端讀不到也不用處理 token。
- **忘記密碼**：`POST /auth/password/forgot` → `POST /auth/password/verify`（6 位數驗證碼，正確時設定 10 分鐘的 `dr_reset` Cookie）→ `POST /auth/password/reset`。
- **跨站請求防護**：POST、PUT、PATCH、DELETE 要帶 `X-Requested-With: daemon-run`（`apiClient` 會自動加），缺少時回傳 `csrf_rejected`。
- **版本**：`/api/v1` 內只做相容的變更（新增路由、回應新增欄位、請求新增選填欄位）；不相容的變更開 `/api/v2`，`v1` 保留到前端全部改完。
- **並行修改**：編修、隱藏、刪除、還原要帶讀到的 `version`；別人先改過時回傳 `conflict`，請重新讀取。

### 轉發

- 開發：`vite.config.ts` 把 `/api/` 轉到 `API_PROXY_TARGET` 的 `/functions/v1/api/`。
- Vercel（<https://beta.daemon-run.app>，部署 `dev` 分支；舊網址 daemon-run.vercel.app 停在 12 月初的版本，不要用）：根目錄的 `vercel.json` 把 `/api/` 轉到 dev 專案的 `/functions/v1/api/`，其他找不到檔案的路徑回傳 `index.html`，讓 React Router 處理。`public/` 裡的實體檔案（例如 `/api-docs/index.html`）優先回傳，不受影響。之後有正式專案時，改 `vercel.json` 的 project ref。Vercel 只需要設定一個環境變數 `VITE_ENABLE_TEST_TOOLS`（見「測試功能的開關」）；Turnstile 的 site key 寫在程式裡（見「機器人驗證」）。

  Vercel 轉發最多等 120 秒，GPX 大檔（約 30 秒）在範圍內；20 MB 的上傳能否經過 Vercel 轉發還沒實測。

### 錯誤代碼

失敗時回傳 `{ "error": { "code" } }`，`apiClient` 會轉成 `ApiError`。代碼清單在 `src/types/api/errors.ts`，每條路由可能的代碼列在 Swagger UI。

| code                        | HTTP | 情況                                                     |
| --------------------------- | ---- | -------------------------------------------------------- |
| `duration_too_short`        | 422  | 時長未滿 10 分鐘                                         |
| `invalid_file_type`         | 422  | 上傳的不是 GPX                                           |
| `invalid_gpx`               | 422  | GPX 毀損或含外部實體參照                                 |
| `file_too_large`            | 413  | GPX 超過 20 MB                                           |
| `possible_duplicate`        | 409  | 匯入時間與既有紀錄重疊；確認後帶 `confirmDuplicate` 重送 |
| `field_read_only`           | 422  | GPS／匯入紀錄修改時間、距離、爬升                        |
| `conflict`                  | 409  | 依據的版本已過期                                         |
| `not_found`                 | 404  | 紀錄不存在、不屬於本人，或刪除已滿 30 天；路徑不存在     |
| `invalid_password`          | 401  | 刪除帳號或修改密碼時，目前密碼錯誤                       |
| `unauthorized`              | 401  | 沒有登入，或登入已失效                                   |
| `invalid_request`           | 400  | 請求格式錯誤                                             |
| `invalid_credentials`       | 401  | 登入時 Email 或密碼不正確                                |
| `account_locked`            | 429  | 連續 5 次登入失敗，15 分鐘內不可登入                     |
| `email_taken`               | 409  | 註冊第一步的信箱已有驗證過的帳號                         |
| `email_not_verified`        | 403  | 信箱未驗證的帳號用正確密碼登入，或未驗證就建立角色       |
| `verification_link_invalid` | 410  | 驗證信連結已過期或已使用                                 |
| `code_invalid`              | 422  | 驗證碼錯誤；另帶 `remainingAttempts`                     |
| `code_expired`              | 410  | 驗證碼超過 30 分鐘、已用過或已輸錯 3 次                  |
| `profile_required`          | 409  | 還沒建立角色                                             |
| `csrf_rejected`             | 403  | 寫入請求缺少 `X-Requested-With`                          |
| `rate_limited`              | 429  | Supabase Auth 的頻率限制，稍後再試                       |
