所有任務完成時 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test` 都要通過。本 change 不改前端畫面，NFR-COM 的檢查項（無障礙、載入與錯誤提示、時區與單位）不受影響，在 4.3 確認註冊、重寄、忘記密碼畫面行為不變。

## 1. 驗證連結依請求來源回到前端

- [x] 1.1 先寫測試：在 `supabase/tests/` 的註冊與重寄 API 測試新增 `AC-AUTH-06 the verification link returns to the frontend where sign-up was submitted`，依 spec 的範例表檢查 `sentMail.verifications` 記下的 `redirectTo`：`Origin: https://daemon-run.vercel.app` 記為該網址、`Origin: http://localhost:5173` 記為該網址、沒有 `Origin` 時不記 `redirectTo`；註冊第一步與 `POST /auth/signup/resend` 各測一次。完成條件：`npm run test:db` 中這些測試在實作前失敗，原因是 `redirectTo` 沒有記下。
- [x] 1.2 [after: 1.1] 落實「驗證連結依請求來源回到前端」的 API 部分：`supabase/functions/api/session.ts` 新增從請求取得 origin 的函式（只接受 `http://`、`https://` 開頭的 origin，其他回傳 undefined），`requestDeps` 填入 `ApiDeps.requestOrigin`；`AuthMail.signUp`、`AuthMail.resendSignup` 增加可省略的 `redirectTo`，`supabaseMail` 以 `options.emailRedirectTo` 傳給 Supabase Auth；`services/auth.ts` 的 `signUp`、`resendSignup` 傳入 `deps.requestOrigin`；`supabase/tests/helpers/api.ts` 的假實作把 `redirectTo` 記進 `sentMail.verifications`。完成條件：1.1 的測試與既有的 `AC-AUTH-03`、`AC-AUTH-05`、`AC-AUTH-06 the verification link signs the user in`、`a used verification link is rejected` 都通過；新增 Vitest 單元測試 `request origin accepts only http and https origins`，以 `https://daemon-run.vercel.app`、`http://localhost:5173`、`null`、`javascript:alert(1)`、缺少標頭五種輸入驗證回傳值。
- [x] 1.3 [after: 1.2] 落實「The verification link signs the user in and leads to character creation」的範本部分：`supabase/templates/confirmation.html` 的連結改為 `{{ .RedirectTo }}/register/verified?token_hash={{ .TokenHash }}`，並更新範本開頭的註解。完成條件：內容檢查範本中不出現 `{{ .SiteURL }}` 與 `supabase.co`；端對端行為在 3.3 手動驗證。

## 2. Supabase Auth 寄信設定

- [x] 2.1 落實「Supabase Auth 經由自訂 SMTP 接 Resend」與「Resend 金鑰只放在環境變數」：`supabase/config.toml` 啟用 `[auth.email.smtp]`（host `smtp.resend.com`、port 465、user `resend`、pass `env(RESEND_API_KEY)`、`admin_email = "noreply@daemon-run.app"`、`sender_name = "daemon run"`），並移除 SendGrid 的範例註解。完成條件：`git grep -nE "re_[A-Za-z0-9_]{20,}" supabase/config.toml` 找不到 Resend 金鑰；在 shell 設好 `RESEND_API_KEY` 後，對驗證用專案執行 `npx supabase config diff` 列出 SMTP 設定，且 pass 沒有以明碼出現在 repo 中。
- [x] 2.2 [after: 2.1] 落實「啟用自訂 SMTP 後取消範本設定的註解」：取消 `[auth.email.template.confirmation]`、`[auth.email.template.recovery]` 的註解，並刪除「免費方案不能改範本」的說明註解。完成條件：對驗證用專案執行 `npx supabase config push` 不再回傳 `entitlement_required`，後台 Authentication → Emails 顯示兩個自訂範本。
- [x] 2.3 [after: 2.1] 落實「每小時寄信上限調高到 30 封」：`[auth.rate_limit] email_sent` 改為 30，`max_frequency` 維持 `1m0s`。先到 Resend 定價頁確認免費方案的每日與每月上限，數字與 design.md 的估計不同時，把實際上限與調整後的數值寫回 design.md。完成條件：`npx supabase config diff` 顯示 `email_sent` 從 2 變 30；design.md 記錄了查證結果。
- [x] 2.4 [after: 2.5] 確認本機 `supabase start` 使用本機測試信箱：在 worktree 啟動本機 Supabase（不設定 `RESEND_API_KEY`）、`npx supabase functions serve api`、`npm run dev -- --mode localdb` 後註冊一次。完成條件：註冊成功，信件出現在 <http://localhost:54324>，信中連結開回 `http://localhost:5173/register/verified?...`；結果寫進 `supabase/README.md`「寄信」。
- [x] 2.5 [after: 2.1] 落實「只在雲端專案經由 Resend 寄信，本機用測試信箱」：`supabase/config.toml` 的 `[auth.email.smtp]` 從基本設定移到 `[remotes.dev]`、`[remotes.verify]`（依 `project_id` 對應 dev 與驗證用專案），範本與 `email_sent` 留在基本設定。完成條件：`npx supabase config diff --remote=xxvzvihyaqmjwamtwdwa` 與 `--remote=qsccqyhvgoxvnzhtsonk` 的 `local_scope` 分別為 `remotes.dev`、`remotes.verify`，且與已推送的雲端設定沒有差異；在暫存複本改動遠端區塊與基本設定的欄位時，差異中都看得到。

## 3. 寄信網域與雲端驗證

- [x] 3.1 落實「寄信網域直接使用 daemon-run.app」：確認網域已開啟自動續約、由團隊共用帳號管理；在 Resend 新增 `daemon-run.app`，依 Resend 後台列出的記錄加上 SPF、DKIM，並在 `_dmarc.daemon-run.app` 加上 DMARC。Resend 驗證通過前，可暫時把 `admin_email` 設為 `onboarding@resend.dev` 先完成 3.3 中寄給 Resend 帳號本人的部分。完成條件：Resend 後台顯示 `daemon-run.app` 狀態為 Verified；`nslookup -type=txt _dmarc.daemon-run.app` 查得到 DMARC 記錄。
- [x] 3.2 [after: 3.1] 確認寄件地址為 `noreply@daemon-run.app`：若 3.1 期間暫用 `onboarding@resend.dev`，Resend 驗證通過後把 `admin_email` 改回 `noreply@daemon-run.app` 並推送。完成條件：`supabase/config.toml` 的 `admin_email` 為 `noreply@daemon-run.app`，推送後 `npx supabase config diff` 沒有差異。
- [x] 3.3 [after: 1.3, 2.2, 2.3, 3.2] 落實「Authentication emails are sent from the project's own sending domain」的雲端驗證：先推到驗證用專案，再推到 dev 專案（`--remote=xxvzvihyaqmjwamtwdwa`，推送前 `config diff` 只出現 SMTP、範本與寄信上限），部署 `api` 函式後，用非專案成員的 Gmail 與 Outlook 信箱手動走 `AC-AUTH-05 the verification email arrives within 1 minute`、`AC-AUTH-06 the verification link returns to the frontend where sign-up was submitted`（分別從 `https://beta.daemon-run.app` 與 `http://localhost:5173` 註冊）、`AC-AUTH-11 only a registered email receives the reset code email`、`AC-AUTH-17 an unverified user can resend the verification email from sign-in`、`the sending domain passes SPF, DKIM and DMARC`。同時確認 design.md Risks 的三項：Vercel 與 Vite 轉發後 `Origin` 有到達 `api` 函式；以不在允許清單內的 `Origin` 註冊時連結退回 `site_url`；兩個信箱是否進收件匣。完成條件：每個情境的收信時間、是否進收件匣、SPF／DKIM／DMARC 結果記錄在 PR 說明；任何一項不符時依 design.md Risks 的對策修正後重測。

## 4. 文件與收尾

- [x] 4.1 [after: 2.4, 2.5, 3.3] 更新 `supabase/README.md`：寄信改由 Resend、`RESEND_API_KEY` 的設定方式（只在 shell 設定，不放進沒被忽略的檔案）、範本已套用、`email_sent` 新上限、2.4 的本機寄信結果，並刪除「內建寄信服務每小時只寄 2 封、只寄給專案成員」「這兩個流程只能用 test:db 測」的過時說明。完成條件：內容檢查 README 中不再出現「#40 後再取消註解」與 SendGrid。
- [x] 4.2 [after: 3.3] 在 GitHub issue #40 留言：Resend 帳號、寄信網域與 `RESEND_API_KEY` 已可供通知信使用，附上 3.3 的送達結果。完成條件：#40 有這則留言。
- [x] 4.3 [after: 1.3, 4.1] 收尾檢查。完成條件：`npm run test`、`npm run test:db`、`npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run build` 通過；`git diff dev -- src/features` 沒有變更，註冊、重寄、忘記密碼畫面行為不變（NFR-COM-06、NFR-COM-08 不受影響）。

## 變更紀錄

2026-12-14：網域確定為 `daemon-run.app`，不使用子網域。原 3.2「確認正式網域」要更新的 proposal、design、spec 與 issue #111、#40 已在本次更新中處理，因此改寫為確認寄件地址從暫用的 `onboarding@resend.dev` 換回正式地址；3.1 改為驗證 `daemon-run.app`。

2026-12-15：2.4 實測發現 SMTP 寫在基本設定時，本機 `supabase start` 也改用 Resend 寄信，沒有金鑰就無法註冊。使用者決定雲端專案分開設定，新增 2.5；2.1 已完成的內容（SMTP 寫在基本設定）由 2.5 改為只在 `[remotes.dev]`、`[remotes.verify]`。2.4 改為確認本機使用測試信箱。

2026-12-15：測試站 `beta.daemon-run.app` 與正式站 `daemon-run.app` 已接上 Vercel，兩個站目前都使用 dev 專案。3.3 從 beta 註冊時連結回到 localhost，原因之一是新網域不在 `additional_redirect_urls`，已把兩個網域加進允許清單；3.3 改從 `https://beta.daemon-run.app` 測試。兩個站分別接不同 Supabase 專案的設定不在本 change 範圍。

2026-12-15：3.3 從 `http://localhost:5174` 註冊時連結回到 5174。查 Supabase Auth 原始碼（`IsRedirectURLValid`）確認本機網址不檢查埠號、本機 IP 一律接受，屬預期行為；退回 `site_url` 的測試要改用不在允許清單內的非本機網域（例如 Vercel 預覽網址）。design.md Risks 已補充。

2026-12-15：使用者決定 3.3 以已完成的項目結案，其餘記為未測：Outlook 收件、`AC-AUTH-17` 從登入頁重寄、`AC-AUTH-11` 忘記密碼只寄給已註冊信箱、以非本機網域測試退回 `site_url`。已測：Gmail 從 `https://beta.daemon-run.app` 註冊，幾秒內進收件匣，連結回到 beta 並完成驗證；SPF、DKIM、DMARC 皆 PASS。未測項目在 PR 說明列出。

2026-12-23：使用者確認 `AC-AUTH-11`（忘記密碼只寄給已註冊信箱）與 `AC-AUTH-17`（從登入頁重寄驗證信）已實測沒有問題。仍未測：Outlook 收件、以非本機網域測試退回 `site_url`，封存時列為已知缺口。
