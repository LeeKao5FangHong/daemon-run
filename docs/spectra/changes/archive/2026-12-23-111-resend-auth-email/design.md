## Context

註冊第一步、重寄驗證信、忘記密碼都由 `api` 函式呼叫 Supabase Auth，再由 Supabase Auth 寄信（`supabase/functions/api/deps.ts` 的 `supabaseMail`：`signUp`、`resendSignup`、`sendPasswordResetCode`）。目前用 Supabase 內建寄信服務，有三個限制：

- 每小時只寄 2 封（`supabase/config.toml` 的 `[auth.rate_limit] email_sent = 2`），而且只寄得到專案成員的信箱。
- 免費方案用內建寄信服務時不能改範本，`config push` 回 `entitlement_required`，所以 `[auth.email.template.confirmation]`、`[auth.email.template.recovery]` 先註解（64-align-member-api design.md）。雲端寄出的是 Supabase 預設範本：驗證連結回不到前端、驗證碼信不顯示 6 位數。
- `confirmation.html` 的連結以 `{{ .SiteURL }}` 為基底，dev 專案的 `site_url` 是 `http://localhost:5173`。

前端一律呼叫同源的 `/api/v1/...`：本機由 Vite 開發伺服器轉發（`vite.config.ts` 的 `server.proxy`），部署版由 Vercel 轉發（`vercel.json` 的 `rewrites`）。`supabase/config.toml` 是雲端 Auth 設定的唯一來源，以 `npx supabase config push` 推到 dev 專案與驗證用專案（`supabase/README.md`）。

`test:db` 把 `AuthMail` 換成假實作（`supabase/tests/helpers/api.ts` 的 `sentMail`），用 admin API 的 `generateLink` 取得 token，不寄出任何信。

## Goals / Non-Goals

**Goals:**

- 驗證信、重寄的驗證信、忘記密碼驗證碼信經由 Resend 寄出，任何信箱都收得到，1 分鐘內送達（NFR-AUTH-06）。
- 兩封信套用 `supabase/templates/` 的範本，信中不出現 Supabase 的網域。
- 驗證連結回到使用者送出註冊或重寄時所在的前端網址（AC-AUTH-06）。
- 寄信網域設定 SPF、DKIM、DMARC（NFR-NOTI-03）。

**Non-Goals:**

- 帳號安全信、每週摘要、一鍵退訂：屬於 #40，會沿用本 change 的 Resend 帳號與網域。
- 信件外觀依設計稿改版：屬於 #27 的設計範圍，本 change 只改連結的網址基底。
- 網站改用 `daemon-run.app` 網址：與寄信無關，另行處理。
- 用 Resend API 或 Supabase Send Email Hook 自行寄信：見下方決定。
- 修改前端畫面：註冊、重寄、忘記密碼的畫面與 API 回應格式都不變。

## Decisions

### Supabase Auth 經由自訂 SMTP 接 Resend

在 `supabase/config.toml` 啟用 `[auth.email.smtp]`：host `smtp.resend.com`、port 465、user `resend`、pass `env(RESEND_API_KEY)`、`admin_email = "noreply@daemon-run.app"`、`sender_name = "daemon run"`。寄信仍由 Supabase Auth 負責，`AuthMail` 的寄信方式不變，也不新增套件。

考慮過的做法：Supabase 的 Send Email Hook，由我們的 Edge Function 呼叫 Resend API。它適合用 React Email 寫範本或寄信時要加邏輯；現在範本是純 HTML、沒有額外邏輯，Hook 只會多出一段要維護和測試的程式，所以不採用。#40 的通知信不經過 Supabase Auth，到時候再決定用 SMTP 還是 Resend API。

### 只在雲端專案經由 Resend 寄信，本機用測試信箱

2026-12-15 實測：SMTP 寫在 `config.toml` 的基本設定時，本機 `npx supabase start` 也改用 Resend 寄信，沒有 `RESEND_API_KEY` 就無法註冊（Supabase Auth 回 `Error sending confirmation email`）。使用者決定雲端專案分開設定：`[auth.email.smtp]` 從基本設定移除，改寫在 `[remotes.dev]`（`project_id = "xxvzvihyaqmjwamtwdwa"`）與 `[remotes.verify]`（`project_id = "qsccqyhvgoxvnzhtsonk"`）底下。範本、`email_sent` 等其他設定留在基本設定，兩個雲端專案沿用。

以唯讀的 `npx supabase config diff --remote=<ref>` 確認：`local_scope` 分別為 `remotes.dev`、`remotes.verify`；在暫存複本中改動遠端區塊的 `sender_name` 與基本設定的範本主旨、`email_sent`，三項都出現在差異中，表示遠端區塊會被讀取、基本設定也會沿用。

考慮過的做法：基本設定保留 SMTP，本機也設定金鑰。每個組員都要拿到金鑰、本機測試會寄出真的信並用掉 Resend 每日額度，所以不採用。

### 啟用自訂 SMTP 後取消範本設定的註解

取消 `[auth.email.template.confirmation]`、`[auth.email.template.recovery]` 的註解。限制只在內建寄信服務時存在，接上自訂 SMTP 後 `config push` 可以推送範本。

### 驗證連結依請求來源回到前端

`confirmation.html` 的連結改為 `{{ .RedirectTo }}/register/verified?token_hash={{ .TokenHash }}`。註冊第一步與重寄時，`api` 函式讀請求的 `Origin` 標頭，以 `emailRedirectTo` 傳給 Supabase Auth（`auth.signUp` 的 `options.emailRedirectTo`、`auth.resend` 的 `options.emailRedirectTo`）。

- 網址是否允許交給 Supabase Auth 判斷：`config.toml` 的 `additional_redirect_urls` 列出 `http://localhost:5173`、正式站 `https://daemon-run.app`、測試站 `https://beta.daemon-run.app` 與過渡期的 `https://daemon-run.vercel.app`（兩個站目前都接 dev 專案）。不在清單內時，Supabase Auth 改用 `site_url`。
- `Origin` 標頭不存在或不是 `http://`、`https://` 開頭的 origin 時，不帶 `emailRedirectTo`，連結用 `site_url`。
- `AuthMail.signUp`、`AuthMail.resendSignup` 增加可省略的 `redirectTo` 參數；`test:db` 的假實作把它記進 `sentMail.verifications`，測試用來確認傳了哪個網址。

考慮過的做法：前端在請求主體多帶一個 `redirectTo` 欄位。這會改動 `/api/v1` 的請求格式，前端也要跟著改；`Origin` 是瀏覽器自動帶的，前後端介面都不用變，所以不採用。另外也考慮過在 `api` 函式自己維護允許清單，但會和 `additional_redirect_urls` 重複，改用 Supabase Auth 的判斷。

### 寄信網域直接使用 daemon-run.app

網域已購買為 `daemon-run.app`（2026-12-14 使用者決定），直接用根網域寄信，不另設子網域。在 Resend 驗證 `daemon-run.app`，依 Resend 後台列出的記錄加上 SPF、DKIM，DMARC 設在 `_dmarc.daemon-run.app`。網域與 Resend 帳號用團隊共用的帳號管理並開啟自動續約，不掛在個人帳號下。

討論時曾考慮以組織網域 `lk5fh.party` 加專案子網域 `daemonrun.lk5fh.party` 寄信，讓組織內各專案的寄信信譽分開；實際購買的是專案專屬的網域，信譽本來就獨立，不需要子網域。

Resend 驗證網域完成前，可先把 `admin_email` 設成 Resend 的測試寄件地址 `onboarding@resend.dev` 打通流程；它只寄得到 Resend 帳號本人的信箱。

### 每小時寄信上限調高到 30 封

`[auth.rate_limit] email_sent` 從 2 調成 30。Resend 免費方案每日 100 封、每月 3,000 封、最多 3 個網域，API 每秒 10 個請求（2026-12-14 查證 resend.com/pricing 與 Resend 文件「Account Quotas and Limits」）。30 封／小時是估計值，可以應付開發與 Demo，又不會在短時間內耗盡每日額度；Demo 前若實際寄信量接近每日上限，再評估升級方案。`max_frequency = "1m0s"`（同一信箱兩次寄信間隔）維持不變，與重寄按鈕的 60 秒一致。

### Resend 金鑰只放在環境變數

`config.toml` 只寫 `env(RESEND_API_KEY)`。執行 `npx supabase config push` 的人先在 shell 設定 `RESEND_API_KEY`。repo 的 `.gitignore` 只忽略 `*.local`，所以金鑰不放進 `supabase/.env` 這類沒有被忽略的檔案。

## Implementation Contract

**行為**

- 在任何信箱註冊，1 分鐘內收到寄件人「daemon run」、寄件地址 `noreply@daemon-run.app` 的驗證信，內容是 `confirmation.html`。
- 在 `https://beta.daemon-run.app`（或允許清單內的其他網址）註冊或重寄，驗證連結開啟同一個網址的 `/register/verified?token_hash=…`；在 `http://localhost:5173` 則開啟本機的頁面；其他來源開啟 `site_url`。
- 忘記密碼信是 `recovery.html`，顯示 6 位數驗證碼。
- 未驗證的使用者在登入頁按重寄，收到新的驗證信。

**介面**

- `AuthMail.signUp(input, clientIp?, redirectTo?)`、`AuthMail.resendSignup(email, clientIp?, redirectTo?)`：`redirectTo` 是前端的 origin（例如 `https://daemon-run.vercel.app`），省略時不帶 `emailRedirectTo`。
- 從 Hono 的請求取得 origin 的函式放在 `supabase/functions/api/session.ts`，與 `clientIpOf` 並列，由 `requestDeps` 填入 `ApiDeps`（新增 `requestOrigin?: string`）。
- `/api/v1/auth/signup`、`/api/v1/auth/signup/resend` 的請求與回應格式不變。

**失敗情況**

- `Origin` 缺少或格式不對：不帶 `emailRedirectTo`，連結用 `site_url`，請求照常成功。
- Supabase Auth 寄信失敗：維持現有處理（`signUp` 的 429 回 `rate_limited`；`resendSignup`、`sendPasswordResetCode` 只記錄錯誤，回應不變）。

**驗收方式**

- `npm run test:db`：AC-AUTH-06 的來源網址測試（從 `vercel` 來源、`localhost` 來源、無 `Origin` 三種情況，檢查 `sentMail.verifications` 記下的 `redirectTo`）。
- 手動：在雲端 dev 專案以非專案成員的 Gmail、Outlook 信箱走 AC-AUTH-05、06、11、17，記錄收信時間、是否進收件匣，以及 Gmail「顯示原始郵件」的 SPF、DKIM、DMARC 結果。
- `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test` 通過。

**範圍**

- 包含：`supabase/config.toml` 的 SMTP（只在 `[remotes.dev]`、`[remotes.verify]`）、範本、寄信上限；`confirmation.html` 的連結；`api` 函式傳 `emailRedirectTo`；Resend 與 DNS 設定；`supabase/README.md`。
- 不包含：見 Non-Goals。

## Risks / Trade-offs

- [新網域還沒有寄信紀錄，初期較容易被歸到垃圾信] → 設好 SPF、DKIM、DMARC，並手動測試 Gmail、Outlook 是否進收件匣；結果記錄在 PR 說明。
- [根網域寄信，信譽與之後在 `daemon-run.app` 寄出的其他信共用] → 目前只有驗證信與驗證碼信；#40 的通知信若量大，再評估改用子網域。
- [Vercel 轉發或 Vite 開發伺服器轉發後，`Origin` 標頭沒有到達 `api` 函式] → 實作時先記錄兩種環境實際收到的 `Origin`；若缺少，改從 `Referer` 取 origin，或回頭評估請求主體帶欄位的做法。
- [不在允許清單內的 `redirect_to`，`{{ .RedirectTo }}` 沒有退回 `site_url`] → 實作時用不在清單內的 `Origin` 實測信中連結；若沒有退回，改在 `api` 函式比對允許清單後才傳 `emailRedirectTo`。實測時要用非本機的網域：Supabase Auth 對 `site_url` 同主機名的本機網址不檢查埠號（`localhost` 任何埠號都接受），本機 IP（例如 `127.0.0.1`）也一律接受，所以 `http://localhost:5174` 會照原樣回到 5174，不代表允許清單失效。
- [本機 `supabase start` 讀到 SMTP 設定會改用 Resend 寄信] → 已在實測中發生（沒有金鑰時註冊回 `Error sending confirmation email`），改為只在雲端專案設定 SMTP，見「只在雲端專案經由 Resend 寄信，本機用測試信箱」。
- [Vercel 預覽部署的網址不在允許清單內] → 預覽版的驗證連結會開到 `site_url`；需要時再把預覽網址加進 `additional_redirect_urls`。
- [Resend 網域驗證需要等 DNS 生效] → 等待期間先用 `onboarding@resend.dev` 打通流程，驗證通過後再換回 `noreply@daemon-run.app`。

## Migration Plan

1. 在 Resend 驗證 `daemon-run.app`，加上 DNS 記錄。
2. 合併前，先推到驗證用專案並手動測試，再推到 dev 專案。推送一律用 `node .claude/skills/cloud-update/scripts/push-config.mjs <ref> .`，不要直接 `config push`，以免清空寄信密碼（見 `supabase/README.md`「手動推送」）。推送前都先看 `config diff`，只應出現 SMTP、範本與寄信上限。
3. 部署 `api` 函式。
4. 退回：實作把 SMTP 放在 `config.toml` 最後的 `[remotes.dev.auth.email.smtp]` 與 `[remotes.verify.auth.email.smtp]`。把這兩段的 `enabled` 改為 `false`、兩個範本設定改回註解並推送，即恢復內建寄信服務；`api` 函式多傳的 `emailRedirectTo` 不影響內建寄信服務。

## Open Questions

（無）
