## Context

#21（PR #55）建立了 `/api/v1` 的會員端點與 `profiles` 表，當時的規格是「一次送出註冊兩步的欄位，註冊後直接登入，信箱驗證不擋使用」、「忘記密碼寄重設連結」，並有頭像、出生年與修改信箱。#47、#62 改版後：

- 註冊第一步填暱稱、信箱、密碼，送出後要先點驗證信，才能進入第二步「建立角色」填性別、身高、體重（FR-AUTH-01..05、FR-AUTH-13）。
- 忘記密碼改寄 6 位數驗證碼，30 分鐘有效、只能用一次、最多輸錯 3 次，重新發送間隔 60 秒（FR-AUTH-09）。
- 頭像、出生年、修改信箱都移除；帳號與個人資料的 FR／AC 重新編號。
- #54 決定每週目標要記錄變更歷史（WeeklyGoalChange），寫入由本 change 負責。

現況重點：

- Auth 由 Supabase Auth 管理，API 以 service role（`deps.admin`）與前端金鑰的 client（`createAuthClient`）呼叫；會寄信的 Auth 操作集中在 `ApiDeps.mail`（`AuthMail`），`test:db` 換成記錄呼叫的假實作。
- `test:db` 連共用的雲端 dev 專案，`supabase/config.toml` 是雲端 Auth 設定的唯一來源（#21 design「config.toml 是雲端 Auth 設定的唯一來源」）。
- 雲端專案用 Supabase 內建寄信服務時不能改信件範本，也只寄得到專案成員的信箱；自訂寄信服務屬於 #40。

另外，PR #53（#52）把紀錄的標題、心情、標籤改為 MVP，並註明併進 #21 的 change；#21 封存時沒有併入，`activities` 沒有 `title`、`mood`，也沒有標籤的資料表與端點。2026-12-08 使用者決定併進本 change。

2026-12-08 使用者決定：登入 30 天採「最後一次使用後 30 天」；未驗證信箱以正確密碼登入時提示先驗證；未驗證信箱重新註冊時取代舊帳號；驗證連結與驗證碼都是 30 分鐘。

## Goals / Non-Goals

**Goals:**

- 註冊兩段、信箱驗證、建立角色、6 位數驗證碼的忘記密碼都可經 `/api/v1` 完成，並有 `test:db` 測試覆蓋 spec 的每個 Scenario。
- `profiles` 與 API 的欄位、範圍與規格一致；頭像、出生年、修改信箱的程式、資料與政策完全移除。
- 每週目標每次設定都留下 WeeklyGoalChange。
- Spectra spec、測試名稱與程式註解使用新編號。
- 紀錄的標題、心情、標籤可經 `/api/v1` 新增、修改、篩選與顯示，標籤可搜尋、建立、刪除。

**Non-Goals:**

- 前端畫面與 `lib/auth.ts`、`api.http.ts`（#28、#30、#39）；標題、心情、標籤的畫面（#31、#33、#36、PR #59）。
- 歷史列表的日期區間篩選：規格有寫，但不屬於本次補的需求，另行處理。
- 選定與接上自訂寄信服務、帳號安全通知信（#40）；本 change 只提供範本檔。
- 連續運動週數改讀 WeeklyGoalChange（#35）。
- 期滿刪除帳號的排程（#39）。

## Decisions

### 註冊第一步只建立未驗證帳號，暱稱暫存在 Auth 的 user metadata

`POST /auth/signup` 呼叫 Supabase Auth 的 signUp（專案開啟 `enable_confirmations`），暱稱放進 `user_metadata.nickname`，不建立 `profiles`。開啟信箱驗證後 signUp 不回傳 session，所以第一步不登入。

替代方案：第一步就建立 `profiles` 並讓 gender、height、weight 可為 null。缺點是「沒有建立角色的個人資料」會流到所有讀 profile 的地方，每處都要判斷。

### 用 service role 函式查信箱狀態，決定 email_taken 或取代未驗證帳號

開啟信箱驗證後，Supabase 對已存在的信箱一樣回傳成功（為了不透露帳號是否存在），API 無法從 signUp 的結果判斷。新增 `public.auth_email_status(p_email text)`（security definer，只授權 service_role），回傳 `none`、`unverified`、`verified`：

- `verified` → `email_taken`（AC-AUTH-03）。
- `unverified` → 以 admin API 刪除舊帳號，再重新 signUp（使用者決定）。
- `none` → signUp。

AC-AUTH-03 要求第一步就提示，等於公開「這個信箱已註冊」；NFR-AUTH-02 只規範登入與忘記密碼，所以不衝突。第一步仍受 Supabase Auth 依 IP 的頻率限制（`rate_limited`）。

### 信箱驗證連結指向前端，由 API 驗證並登入

驗證信範本的連結為 `{{ .SiteURL }}/register/verified?token_hash={{ .TokenHash }}`；前端頁面取出 `token_hash` 呼叫 `POST /auth/email/verify`，API 以 `verifyOtp({ token_hash, type: 'email' })` 驗證並設定登入 Cookie。前端路由名稱由 #28 決定，路徑變動時改範本即可。

替代方案：用 Supabase 預設的 `{{ .ConfirmationURL }}`。它驗證後把 token 放在網址片段轉回前端，前端不使用 Supabase client，接不起來，也違反 NFR-AUTH-04。

### 建立角色由 API 以 service role 寫入，前端角色不能直接新增 profiles

`POST /me/profile` 需要已登入、`email_confirmed_at` 不為 null 的使用者，以 admin client 新增 `profiles`；已存在時回傳 `conflict`。撤銷 `authenticated` 對 `profiles` 的 insert 權限，避免繞過信箱驗證直接建立。

### 未建立角色時，需要個人資料的端點回傳 profile_required

讀取個人資料、新增或編修紀錄、趨勢等需要體重或時區的端點，在 `profiles` 不存在時回傳新的錯誤代碼 `profile_required`（409）。`GET /auth/session`、登入與驗證信箱的回應加上 `hasProfile`，前端據此導向建立角色。

### 未驗證信箱登入回傳 email_not_verified

Supabase Auth 對未驗證帳號的正確密碼回傳 `email_not_confirmed`；API 轉成 `email_not_verified`（403），不計入登入失敗次數。錯誤密碼仍回傳 `invalid_credentials`，所以只有知道密碼的人才看得到這個提示（使用者決定）。

### 忘記密碼用 Supabase 的 recovery OTP，次數與間隔在 API 計數

- Supabase Auth 的 `otp_length` 改為 6；`otp_expiry` 維持 1800 秒。這個設定也套用到驗證連結，所以驗證連結同樣 30 分鐘（使用者決定）。
- Supabase 對錯誤與過期的驗證碼回傳同一種錯誤，也沒有「最多輸錯 3 次」。新增 `public.password_reset_codes`（主鍵 `email_hash`，欄位 `sent_at`、`failed_attempts`、`consumed_at`；不開放給前端角色），由 API 判斷：
  - 每次驗證前先呼叫 `claim_password_reset_attempt`：在同一句 SQL 裡確認驗證碼還能用（30 分鐘內、`consumed_at` 為 null、`failed_attempts` 未滿 3）並把 `failed_attempts` 加 1，回傳扣完後的剩餘次數。不能用時回傳 null → `code_expired`（410），不呼叫 Supabase。先扣再驗證，同時送出多個請求也最多驗證 3 次（2026-12-08 verify 指出原本「先查、驗證失敗後才加 1」可以被同時送出的請求繞過）。
  - 接著呼叫 `verifyOtp({ email, token, type: 'recovery' })`：失敗且剩餘次數大於 0 → `code_invalid`（422）與 `remainingAttempts`；剩餘 0 → `code_expired`。成功 → `consume_password_reset_code` 標記已使用。
- 60 秒間隔（AC-AUTH-16）也用 `sent_at` 判斷，對已註冊與未註冊的信箱一樣計算，所以 `rate_limited` 不會透露帳號是否存在。未註冊的信箱也寫一列，但不寄信。
- `email_hash` 沿用登入鎖定的算法（小寫後 SHA-256），不存明文信箱。

### 驗證碼正確後以短效 Cookie 授權設定新密碼

`POST /auth/password/verify` 成功時，把 verifyOtp 回傳的 access token 存進 HttpOnly Cookie `dr_reset`（path `/api`，10 分鐘），並把該列 `consumed_at` 設為現在。`POST /auth/password/reset` 讀這個 Cookie 修改密碼、撤銷該帳號全部 session、清除 Cookie；沒有 Cookie 或 token 無效時回傳 `code_expired`。

替代方案：驗證碼與新密碼一次送出。AC-AUTH-15 要求輸入驗證碼後就顯示剩餘次數，畫面也先驗證碼再設定密碼，所以要分兩步。

### 錯誤回應可帶 remainingAttempts

`errorResponseSchema` 的 `error` 物件新增選填的 `remainingAttempts`（整數），只有 `code_invalid` 會帶。這是相容的新增，不需要 `/api/v2`。

### 每週目標變更紀錄用資料表加 trigger 寫入

新增 `public.weekly_goal_changes`（`id`、`user_id`、`weekly_goal_count` 1–7、`effective_week_start` date、`created_at`；唯一鍵 `(user_id, effective_week_start)`）。`profiles` 的 after insert、after update of `weekly_goal_count` trigger 以該使用者時區計算本週週一，upsert 一列，同一週改多次只留最後一次。用 trigger 而不是在 API 寫兩次，確保任何寫入 `profiles` 的路徑都會留下紀錄，且與 `profiles` 在同一交易。前端角色只能讀自己的列。migration 為既有的 `profiles` 補一列：`effective_week_start` 為建立當週的週一，目標為目前的值。

### profiles 欄位改版

- 新增 `gender`（text，check male／female／undisclosed）、`height_cm`（numeric(4,1)，check 100–250）。既有的 dev 帳號沒有這兩個值，所以資料庫欄位允許 null；API 的建立角色要求必填，回應的型別也允許 null，前端可請這些舊帳號補填。
- 體重 check 改為 20–200，用 `not valid` 加上，舊資料超出範圍時 migration 不會失敗，新寫入才檢查。
- 移除 `birth_year`、`avatar_url`；欄位層級的授權隨欄位刪除，另授權 `gender`、`height_cm` 的 update。
- `default_activity_type` 的預設 walk 已經存在，只把「已回報待確認」的註解改成依規格。

### 頭像 bucket 先用 Storage API 清空再移除

Supabase 不允許用 SQL 直接刪除 `storage.objects`，所以 migration 只刪除 `avatars` 的三條政策；bucket 內的檔案與 bucket 本身用 Storage API 清空並刪除（一次性的步驟，寫在 Migration Plan）。

### 移除修改信箱與頭像的程式

刪除 `PUT /me/email`、`PUT/GET /me/avatar` 的路由、服務、`AuthMail.requestEmailChange`、`EmailChangeError`、型別與測試。OpenAPI 文件隨路由定義產生，刪除路由後文件自動移除。

### 登入 30 天以最後一次使用起算

維持 #21 的做法：每次以 refresh token 換新 session 時重新寫 Cookie，`maxAge` 30 天，所以 30 天沒有使用才需要重新登入（使用者決定）。只更新 spec 與註解，不改程式。

### 密碼規則改為至少 8 碼且含英文與數字

`passwordSchema` 加上英文與數字的檢查；`config.toml` 的 `minimum_password_length` 改為 8、`password_requirements` 改為 `letters_digits`，讓直接呼叫 Supabase Auth 也擋得住。註冊、重設密碼、修改密碼共用同一個 schema。

### 寄信操作集中在 AuthMail，test:db 不寄真的信

`AuthMail` 改為 `signUp`、`resendSignup`、`sendPasswordResetCode`。正式實作呼叫 Supabase Auth（由 Supabase 寄信）；`test:db` 的假實作用 admin API 建立未驗證帳號，並以 `generateLink` 取得 `hashed_token` 與 `email_otp`，記在 `sentMail` 裡，測試拿來驗證，不寄出任何信。

### 標題與心情存在 activities，既有紀錄以預設標題補上

`activities` 新增 `title`（text，check 去掉前後空白後 1–120 字）與 `mood`（text，check happy／neutral／sad，可為 null）。migration 先加可為 null 的 `title`，以 SQL 依 `started_at` 在 `timezone` 的當地時間與 `type` 補上預設標題，再設為 not null。字數以 Unicode 字元計算（Postgres `char_length` 與 TypeScript 的 `[...text].length` 一致）。

### 預設標題在前後端共用同一個函式

`src/types/api/activities.ts` 匯出 `defaultActivityTitle(type, startedAtMs, timeZone)`，用 `Intl.DateTimeFormat` 取當地時分判斷時段（白天 07:00–15:30、黃昏 15:30–19:00、夜晚 19:00–07:00，含下限不含上限）。API 在新增紀錄沒帶標題時用它產生；前端新增表單的預設值與編輯時的 placeholder（AC-EDIT-12）也用它，結果一致。預設標題只在建立時計算一次，之後改類型或開始時間不改標題。

替代方案：只在後端產生。前端在儲存前就要顯示預設標題，另做一份容易不一致。

### 標籤用 tags 與 activity_tags 兩張表

- `tags`：`id`、`user_id`、`name`（去掉前後空白後 1–20 字）、`created_at`；唯一索引 `(user_id, lower(name))`，同名不分英文大小寫。名稱建立後不能改，不提供改名端點。
- `activity_tags`：`(activity_id, tag_id)` 為主鍵，另存 `user_id` 供 RLS；刪除紀錄或標籤時連帶刪除。
- 兩張表前端角色只讀自己的列；寫入一律走 API（service role）。

### 標籤端點：建立時同名就回傳既有標籤

- `GET /tags?q=`：列出自己的標籤，`q` 不分英文大小寫、包含即符合，依名稱排序。
- `POST /tags`：名稱去掉前後空白；已有同名（不分英文大小寫）時回傳既有標籤（200），否則建立（201）。用 `insert ... on conflict do nothing` 後再查，避免兩個請求同時建立同名標籤。
- `DELETE /tags/{id}`：刪除標籤與它的所有對應，紀錄保留（AC-EDIT-10）。刪除標籤不是修改紀錄，所以不產生編修紀錄、不改紀錄的 `version`。

### 紀錄寫入帶 title、mood、tagIds，標籤對應在同一個交易寫入

新增手動紀錄、匯入 GPX、編修的請求加上 `title`、`mood`、`tagIds`。`tagIds` 必須都是自己的標籤，否則回傳 `invalid_request`。紀錄與標籤對應交給既有的交易寫入 Postgres function 一起寫，紀錄存了但標籤沒存的情況不會發生。

### 修改標題、心情、標籤不重算但留編修紀錄

`title`、`mood`、`tags` 不在重算欄位內，只寫 `activities`、`activity_tags` 與 `activity_edits`，並更新 `editedAt` 與 `version`（FR-EDIT-11、AC-EDIT-09）。編修紀錄中標籤記為欄位 `tags`，改前、改後為標籤名稱陣列（依名稱排序），之後刪除標籤也看得懂當時的內容。空白或超過 120 字的標題回傳 `invalid_request`，不寫入（AC-EDIT-12）。

### 列表回傳標題與心情，可依多個標籤篩選；詳情加上標籤

列表查詢新增 `tagIds`（以逗號分隔的多個 id），回傳有任一標籤的紀錄（AC-HIST-05）；列表項目新增 `title`、`mood`，不含標籤（FR-HIST-09）。詳情新增 `tags: { id, name }[]`。回應只新增欄位，與 `/api/v1` 相容，PR #59 不受影響。

## Implementation Contract

**端點（全部在 `/api/v1` 之下）**

| 方法與路徑 | 登入 | 請求 | 成功回應 | 錯誤代碼 |
| --- | --- | --- | --- | --- |
| POST /auth/signup | 否 | nickname、email、password | 202 `{ email }`，不設 Cookie | invalid_request、email_taken、rate_limited |
| POST /auth/signup/resend | 否 | email | 204（任何信箱都相同） | invalid_request、rate_limited |
| POST /auth/email/verify | 否 | tokenHash | 200 目前使用者（含 hasProfile），設定 Cookie | invalid_request、verification_link_invalid |
| POST /me/profile | 是 | gender、heightCm、weightKg、timezone | 201 個人資料 | invalid_request、email_not_verified、conflict、unauthorized |
| GET /me/profile | 是 | 無 | 200 個人資料 | profile_required、unauthorized |
| PATCH /me/profile | 是 | nickname?、gender?、heightCm?、weightKg?、timezone?、unitSystem?、defaultActivityType?、weeklyGoalCount? | 200 個人資料 | invalid_request、profile_required、unauthorized |
| POST /auth/login | 否 | email、password | 200 目前使用者（含 hasProfile），設定 Cookie | invalid_credentials、email_not_verified、account_locked、rate_limited |
| GET /auth/session | 是 | 無 | 200 目前使用者（含 hasProfile） | unauthorized |
| POST /auth/password/forgot | 否 | email | 204 | invalid_request、rate_limited |
| POST /auth/password/verify | 否 | email、code（6 位數字） | 204，設定 `dr_reset` Cookie | invalid_request、code_invalid（含 remainingAttempts）、code_expired |
| POST /auth/password/reset | 否（用 `dr_reset`） | password | 204，清除 `dr_reset` | invalid_request、code_expired |
| PUT /me/password | 是 | currentPassword、newPassword | 不變 | invalid_password、invalid_request |

| POST /activities/manual、POST /activities/import-gpx | 是 | 原有欄位，加上 title?、mood?、tagIds? | 不變 | 原有錯誤，加上 invalid_request（標題、標籤不合規則） |
| PATCH /activities/{id} | 是 | changes 加上 title、mood、tagIds | 不變 | 原有錯誤，加上 invalid_request |
| GET /activities | 是 | 原有參數，加上 tagIds（逗號分隔） | 項目加上 title、mood | 不變 |
| GET /activities/{id} | 是 | 無 | activity 加上 title、mood、tags | 不變 |
| GET /tags | 是 | q? | 200 `{ items: { id, name }[] }` | unauthorized |
| POST /tags | 是 | name | 201 新標籤，或 200 既有的同名標籤 | invalid_request、unauthorized |
| DELETE /tags/{id} | 是 | 無 | 204 | not_found、unauthorized |

移除：`PUT /me/email`、`PUT /me/avatar`、`GET /me/avatar`。

**資料形狀**

- 目前使用者：`{ id, email, emailVerified, hasProfile }`。
- 個人資料：`{ id, email, nickname, gender, heightCm, weightKg, timezone, unitSystem, defaultActivityType, weeklyGoalCount, deletionRequestedAt }`；`gender`、`heightCm` 允許 null（只有改版前的舊帳號）。
- 錯誤：`{ error: { code, remainingAttempts? } }`。
- 新錯誤代碼與 HTTP：`email_not_verified` 403、`verification_link_invalid` 410、`code_invalid` 422、`code_expired` 410、`profile_required` 409；移除 `reset_link_invalid`。

**資料庫**

- `profiles`：如「profiles 欄位改版」。
- `weekly_goal_changes`：如「每週目標變更紀錄用資料表加 trigger 寫入」；RLS 只讀自己。
- `password_reset_codes`：只有 service role 能讀寫。
- `auth_email_status(text)`：只授權 service role。
- `activities`：新增 `title`（not null）、`mood`。
- `tags`、`activity_tags`：如「標籤用 tags 與 activity_tags 兩張表」。

**Supabase 設定（config.toml）**

`enable_confirmations = true`、`otp_length = 6`、`otp_expiry = 1800`、`minimum_password_length = 8`、`password_requirements = "letters_digits"`。驗證碼信寫明 30 分鐘有效、只能用一次、最多輸錯 3 次（規格要求寫在信中）。

`[auth.email.template.confirmation]` 與 `[auth.email.template.recovery]` 指向 `supabase/templates/` 的設定先保持註解：免費方案用內建寄信服務時不能改範本，`config push` 會回傳 `entitlement_required`（#21 實測）。恢復條件：#40 接上自訂 SMTP 後取消註解並推送。在那之前本機 `supabase start` 也不會套用這兩個範本，信件流程以 `test:db` 驗證。

**驗收**

- `npm run test:db`：spec 每個 Scenario 一個測試，名稱以 AC 編號開頭；`npm run test`、`npm run lint`、`npm run format:check`、`npm run typecheck` 通過。
- `/api/v1/openapi.json` 沒有 `/me/email`、`/me/avatar`，有本表的新端點與欄位。
- 新 migration 在驗證用專案從頭套用通過。

**範圍**

- 包含：上表端點、本 change 全部的 migration、config.toml、範本檔、`src/types/api/`、測試、Spectra spec 與註解的編號更新。
- 不包含：前端、寄信服務、連續週數的讀取、刪除帳號排程、歷史列表的日期區間篩選。

## Risks / Trade-offs

- [雲端專案在 #40 之前不能套用範本] → 驗證信與驗證碼信是 Supabase 預設範本：驗證連結無法回到前端、驗證碼信不顯示 6 位數。`test:db` 用假的寄信實作不受影響；本機 `supabase start` 可套用範本做端對端檢查。在 #40 完成前，前端組員只能用 `test:db` 的方式或本機專案測試這兩個流程。
- [開啟信箱驗證後，雲端內建寄信服務只寄得到專案成員] → 前端組員用自己的信箱註冊測試；寄信量受 Supabase 每小時上限限制。
- [第一步回應 email_taken 會讓人查得到信箱是否註冊] → 規格 AC-AUTH-03 的要求；依 IP 的頻率限制降低大量查詢。
- [刪除未驗證帳號再重建] → 只刪 `email_confirmed_at` 為 null 且沒有 `profiles` 的帳號；刪除失敗時不重建並回傳錯誤。
- [Supabase Auth 的頻率限制也會扣掉一次機會] → 先扣再驗證，`verifyOtp` 回傳 429 時那一次已經扣掉。只在短時間大量請求時發生；使用者可以重新申請驗證碼。
- [password_reset_codes 與 Supabase 的驗證碼不同步] → 每次申請都重設 `sent_at`、`failed_attempts`、`consumed_at`；最終以 Supabase 的 verifyOtp 為準，本表只負責多擋（次數、過期、已用過）。
- [舊帳號的 gender、height_cm 為 null] → 只影響改版前的 dev 帳號；API 型別允許 null，前端可請使用者補填。
- [用 Storage API 刪除 bucket 是手動步驟] → 寫在 Migration Plan，並在 PR 說明；bucket 留著不會影響功能，只是多一個沒用的 bucket。

- [既有紀錄補預設標題用 SQL 計算，與 TypeScript 的函式是兩份實作] → 測試用同一組時間（含 06:59、07:00、15:30、19:00）比對兩邊結果。
- [歷史列表 PR #59 已在開發] → 回應只新增欄位；PR #59 可在本 change 合併後再用 `title`、`mood`。

## Migration Plan

1. PR #55、#66 合併後，把本分支改到 dev 上（`git rebase --onto origin/dev build/21-supabase-schema`）。
2. 以 Storage API 清空並刪除 `avatars` bucket（一次性，對 dev 與驗證用專案各做一次）。
3. `supabase db push` 套用新 migration；`supabase config push` 推送 Auth 設定（先用 `config diff` 確認差異只有本 change 的項目）。
4. `npm run test:db` 通過。

回復：新 migration 只新增表與欄位、刪除兩個沒在用的欄位與政策；要回復時另寫 migration 加回欄位，並把 `enable_confirmations` 改回 false。

## Open Questions

以下為規格沒有寫、由使用者決定的行為，或規格要補的內容，需另開 docs PR 補進 `docs/specs`：

- FR-AUTH-07：「最後一次使用後 30 天」。
- 未驗證信箱以正確密碼登入回傳 `email_not_verified`、未驗證信箱重新註冊時取代舊帳號、驗證連結 30 分鐘有效。
- `docs/specs/shared/api-errors.md` 新增 `email_not_verified`、`verification_link_invalid`、`code_invalid`（含剩餘次數）、`code_expired`、`profile_required`，移除 `reset_link_invalid`。
