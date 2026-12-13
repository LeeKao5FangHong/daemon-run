每個 migration 都推到驗證用專案，以 `npx supabase db reset --remote` 從頭套用確認；`test:db` 連 dev 專案。所有任務完成時 `npm run lint`、`npm run format:check`、`npm run typecheck` 都要通過。NFR-COM-10 檢查項：時區一律存 IANA 名稱，時間點存 `timestamptz`，週一以使用者時區計算。

## 1. 資料庫與 Supabase 設定

- [x] 1.1 新增 migration 落實「profiles 欄位改版」：`profiles` 新增 `gender`（male／female／undisclosed）、`height_cm`（100–250），體重 check 改為 20–200（`not valid`），刪除 `birth_year`、`avatar_url`，授權 `gender`、`height_cm` 的 update；並落實「建立角色由 API 以 service role 寫入，前端角色不能直接新增 profiles」，撤銷 `authenticated` 對 `profiles` 的 insert。完成條件：驗證用專案重設成功；`information_schema.columns` 查得到 `gender`、`height_cm`、查不到 `birth_year`、`avatar_url`；`has_table_privilege('authenticated', 'public.profiles', 'insert')` 為 false。
- [x] 1.2 [after: 1.1] 新增 migration 落實「每週目標變更紀錄用資料表加 trigger 寫入」：建立 `weekly_goal_changes`（唯一鍵 `(user_id, effective_week_start)`、RLS 只讀自己），`profiles` 的 insert 與 `weekly_goal_count` update 以使用者時區的本週週一 upsert 一列，並為既有 profiles 補第一列。完成條件：驗證用專案重設成功；在 SQL 中對同一使用者同一週改兩次目標，只留最後一列；由 3.5 的 AC-PROF-05 測試驗證。
- [x] 1.3 [after: 1.1] 新增 migration：建立只有 service role 能讀寫的 `password_reset_codes`（`email_hash` 主鍵、`sent_at`、`failed_attempts`、`consumed_at`），建立只授權 service role 的 `auth_email_status(text)`（回傳 none／unverified／verified），並刪除 `avatars` 的三條 storage 政策（「頭像 bucket 先用 Storage API 清空再移除」的 SQL 部分）。完成條件：驗證用專案重設成功；`has_function_privilege('anon', 'public.auth_email_status(text)', 'execute')` 與 `authenticated` 皆為 false；`pg_policies` 查不到 `avatars:` 開頭的政策。
- [x] 1.4 更新 `supabase/config.toml` 與 `supabase/templates/`：`enable_confirmations = true`、`otp_length = 6`、`otp_expiry = 1800`、`minimum_password_length = 8`、`password_requirements = "letters_digits"`（「密碼規則改為至少 8 碼且含英文與數字」）；新增驗證信範本，連結為 `{{ .SiteURL }}/register/verified?token_hash={{ .TokenHash }}`（「信箱驗證連結指向前端，由 API 驗證並登入」）；重設密碼範本改為顯示 `{{ .Token }}`，並寫明 30 分鐘有效、只能用一次、最多輸錯 3 次。完成條件：`npx supabase config push` 前的 `config diff` 只列出上述項目；範本檔中不出現 supabase.co。

## 2. 共用型別與寄信介面

- [x] 2.1 更新 `src/types/api/`：`passwordSchema` 要求至少 8 碼且含英文與數字；註冊第一步、重寄、驗證信箱、建立角色、驗證碼、重設密碼的請求 schema；目前使用者加 `hasProfile`；個人資料加 `gender`、`heightCm`（可為 null），體重改 20–200，移除 `birthYear`、`hasAvatar` 與修改信箱、頭像的 schema；錯誤代碼新增 `email_not_verified`、`verification_link_invalid`、`code_invalid`、`code_expired`、`profile_required`，移除 `reset_link_invalid`，並落實「錯誤回應可帶 remainingAttempts」。完成條件：`npm run typecheck` 通過；新增 Vitest 單元測試 `AC-AUTH-02 password schema rejects 7 characters, letters only and digits only` 通過。
- [x] 2.2 [after: 2.1] 落實「寄信操作集中在 AuthMail，test:db 不寄真的信」：`AuthMail` 改為 `signUp`、`resendSignup`、`sendPasswordResetCode`，正式實作呼叫 Supabase Auth；`supabase/tests/helpers/api.ts` 的假實作用 admin API 建立未驗證帳號，並以 `generateLink` 取得 `hashed_token` 與 `email_otp` 記在 `sentMail`。完成條件：`npm run test:db` 中 `test mail helper records the verification token and reset code without sending mail` 通過。

## 3. 端點

- [x] 3.1 [after: 1.3, 2.2] 實作「Sign-up step one creates an unverified account and sends a verification email」，依「註冊第一步只建立未驗證帳號，暱稱暫存在 Auth 的 user metadata」與「用 service role 函式查信箱狀態，決定 email_taken 或取代未驗證帳號」：`POST /auth/signup` 回 202 不設 Cookie，`POST /auth/signup/resend` 一律 204。完成條件：`npm run test:db` 中 `AC-AUTH-02`、`AC-AUTH-03`、`AC-AUTH-05 step one creates the account and sends the verification email without signing in`、`an unverified registration is replaced by a new step one` 通過。
- [x] 3.2 [after: 1.1, 3.1] 實作「The verification link signs the user in and leads to character creation」與「Character creation creates the profile once after the email is verified」：`POST /auth/email/verify`、`POST /me/profile`，目前使用者回應帶 `hasProfile`，並落實「未建立角色時，需要個人資料的端點回傳 profile_required」（讀個人資料、新增與編修紀錄、趨勢）。完成條件：`npm run test:db` 中 `AC-AUTH-06`、`a used verification link is rejected`、`AC-AUTH-04`、`AC-AUTH-14` 與「未建立角色時讀個人資料回傳 profile_required」的測試通過。
- [x] 3.3 [after: 3.1] 更新「Sign-in keeps the session in HttpOnly cookies for 30 days and locks after repeated failures」：落實「未驗證信箱登入回傳 email_not_verified」（不計入失敗次數），並依「登入 30 天以最後一次使用起算」更新 `session.ts` 的註解，不改 Cookie 行為。完成條件：`npm run test:db` 中 `AC-AUTH-05 an unverified account cannot create the profile`、既有的 `AC-AUTH-07`、`AC-AUTH-08`、`AC-AUTH-09` 通過。
- [x] 3.4 [after: 1.3, 2.2] 實作「Password reset uses a six-digit code with limited lifetime and attempts」，依「忘記密碼用 Supabase 的 recovery OTP，次數與間隔在 API 計數」與「驗證碼正確後以短效 Cookie 授權設定新密碼」：`POST /auth/password/forgot`、`/verify`、`/reset`，刪除 `token_hash` 重設流程。完成條件：`npm run test:db` 中 `AC-AUTH-11`、`AC-AUTH-12`（過期、已用過、輸錯 3 次三種情況）、`AC-AUTH-13`、`AC-AUTH-15`、`AC-AUTH-16` 通過。
- [x] 3.5 [after: 1.2, 2.1] 更新「Profile endpoints read and update the signed-in user's profile」與「Changing the password requires the current password」：`GET/PATCH /me/profile` 使用新欄位與範圍，修改密碼套用新的密碼規則。完成條件：`npm run test:db` 中 `AC-PROF-01`、`AC-PROF-02`、`AC-PROF-03`、`AC-PROF-05`（含同一週改兩次的範例）、`AC-ACC-01`、`AC-ACC-02` 通過。
- [x] 3.6 [after: 2.2] 落實「移除修改信箱與頭像的程式」：刪除 `PUT /me/email`、`PUT/GET /me/avatar` 的路由、服務、`EmailChangeError` 與測試。完成條件：`npm run test:db` 中 `the OpenAPI document no longer lists /me/email or /me/avatar` 通過，`grep -rn "avatar\|EmailChange" supabase/functions src/types` 沒有結果。

## 4. 編號更新與部署

- [x] 4.1 [after: 3.5, 3.6] 更新「Account deletion endpoints verify the password and allow cancelling」的編號：測試名稱、程式註解與 `src/types/api/` 的說明中，舊的 FR-ACC、AC-ACC、FR-PROF、AC-PROF 編號改成新編號（刪除帳號為 FR-ACC-02、AC-ACC-03，取消刪除為 FR-ACC-03、AC-ACC-04）。完成條件：`npm run test:db` 中 `AC-ACC-03`、`AC-ACC-04` 通過；`grep -rn "FR-ACC-05\|AC-ACC-05\|FR-PROF-07\|AC-PROF-06\|NFR-PROF-02" supabase src` 沒有結果。
- [x] 4.2 [after: 1.3] 依「頭像 bucket 先用 Storage API 清空再移除」，以 Storage API 清空並刪除 dev 與驗證用專案的 `avatars` bucket，步驟寫進 PR 說明。完成條件：兩個專案的 `storage.buckets` 查不到 `avatars`。

## 5. 紀錄的標題、心情、標籤

- [x] 5.1 新增 migration 落實「標題與心情存在 activities，既有紀錄以預設標題補上」與「標籤用 tags 與 activity_tags 兩張表」：`activities` 加 `title`（not null，1–120 字）、`mood`（happy／neutral／sad 或 null），既有紀錄以 SQL 補預設標題；建立 `tags`（唯一索引 `(user_id, lower(name))`）、`activity_tags`，RLS 只讀自己的列（落實「Users can only access their own data」）；擴充 `save_activity_results` 依 payload 寫入 `title`、`mood` 與標籤對應。完成條件：驗證用專案重設成功；`npm run test:db` 中 `AC-DTL-04 account A cannot read account B's data` 的表格加上 `tags`、`activity_tags`、`weekly_goal_changes` 後通過；`backfilled default titles match defaultActivityTitle` 以 06:59、07:00、15:30、19:00 的紀錄比對 SQL 與 TypeScript 結果一致。
- [x] 5.2 [after: 2.1] 依「預設標題在前後端共用同一個函式」在 `src/types/api/activities.ts` 新增 `defaultActivityTitle`，並在請求與回應 schema 加上 `title`、`mood`、`tagIds`、`tags`（列表項目不含 tags）。完成條件：Vitest 單元測試 `AC-REC-11 default title periods include the lower bound` 以 Asia/Taipei 的 06:59、07:00、15:30、19:00 得到 夜晚的健走、白天的健走、黃昏的健走、夜晚的健走；`npm run typecheck` 通過。
- [x] 5.3 [after: 5.1, 5.2] 實作「Tag endpoints let users find, create and delete their own tags」，依「標籤端點：建立時同名就回傳既有標籤」：`GET /tags`、`POST /tags`、`DELETE /tags/{id}`。完成條件：`npm run test:db` 中 `AC-REC-13`、`AC-REC-14`（含不分大小寫與前後空白的範例）、`AC-EDIT-10` 通過。
- [x] 5.4 [after: 5.3] 更新「Activity write endpoints validate input and reject invalid records」，依「紀錄寫入帶 title、mood、tagIds，標籤對應在同一個交易寫入」：新增手動紀錄與匯入 GPX 接受 `title`、`mood`、`tagIds`，沒帶標題時存預設標題，別人的標籤 id 回傳 `invalid_request`。完成條件：`npm run test:db` 中 `AC-REC-10`、`AC-REC-11`、`AC-REC-12` 與既有的 `AC-REC-02`、`AC-REC-04` 通過。
- [x] 5.5 [after: 5.4] 更新「Activity edits are validated, logged and recomputed」，依「修改標題、心情、標籤不重算但留編修紀錄」：`PATCH /activities/{id}` 接受 `title`、`mood`、`tagIds`，標籤的編修紀錄存名稱陣列。完成條件：`npm run test:db` 中 `AC-EDIT-09`、`AC-EDIT-11`、`AC-EDIT-12` 與既有的 `AC-EDIT-01..04`、`AC-EDIT-08` 通過。
- [x] 5.6 [after: 5.4] 更新「Activity list and detail endpoints return the signed-in user's records」，依「列表回傳標題與心情，可依多個標籤篩選；詳情加上標籤」。完成條件：`npm run test:db` 中 `AC-HIST-05`、`AC-HIST-06` 與既有的 `AC-HIST-01..03`、`AC-DTL-01..04` 通過。

## 6. 收尾

- [x] 6.1 [after: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 4.1, 5.5, 5.6] 收尾檢查。完成條件：`npm run test`、`npm run test:db`、`npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run build` 通過；Swagger UI 的會員、紀錄與標籤端點與 design.md「Implementation Contract」的表一致。

## 變更說明

以下為 2026-12-08 `/spectra-verify` 後的修正，不改已完成任務的原文：

- 4.1 的 grep 完成條件排除 `supabase/migrations/2026120[3-5]*`：這些 migration 已推到 dev 專案，依 `supabase/README.md` 不再修改，其中 `20261203024425_create_profiles.sql` 的註解仍是舊編號 `FR-PROF-07`。
- 3.6 的 `the OpenAPI document no longer lists /me/email or /me/avatar` 在 `supabase/functions/api/openapi.test.ts`，由 `npm run test` 執行，不是 `test:db`。
- 3.4 的輸錯次數改為驗證前先原子地扣一次機會（`claim_password_reset_attempt`），新增測試 `AC-AUTH-12 concurrent attempts cannot claim more than 3 tries`；見 design.md「忘記密碼用 Supabase 的 recovery OTP，次數與間隔在 API 計數」。
- 3.2 補上趨勢端點（`/trends/summary`、`/trends/weekly-kcal`、`/trends/personal-records`）在未建立角色時回傳 `profile_required`，測試併入 `endpoints that need the profile return profile_required before character creation`。
- 1.4 的範本設定先保持註解，原因與恢復條件見 design.md「Implementation Contract」的 Supabase 設定。
- 第二次 `/spectra-verify` 後：補上匯入 GPX 帶標題、心情、標籤的測試（`supabase/tests/importGpx.test.ts`）；生效週的計算改由 `weekly_goal_week_start` 函式提供，測試以 AC-PROF-05 範例的日期驗證；補上重寄驗證信回傳 `rate_limited` 的測試；設定新密碼後登出所有裝置的錯誤改為只忽略 401／404；信件範本的註解不再出現 Supabase 網域。
