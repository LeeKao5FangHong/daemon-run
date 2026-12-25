## Why

好友系統的前端與範例資料層已在 #220（PR #230）完成，但資料只存在這台裝置的 localStorage，不能真的跨帳號互動。這個 change（issue #228）做真正的後端：好友資料表與 API，並把前端的 `friendApi` 從範例實作改接 `/api/v1/friends`，畫面不用改。規格在 `docs/specs/09-friend/friend.md`（PR #223，尚未合併）；規格沒寫的數值與規則標為暫定。

## What Changes

- **資料庫 migration**（`supabase/migrations/20261224010000_create_friends.sql`）：
  - `profiles` 新增 `last_seen_at`；通知類型限制加上 `friend_nudge`
  - 新資料表 `friendships`、`friend_blocks`、`friend_display_settings`、`friend_nudges`（皆開 RLS、不給前端直接讀寫）與 `internal.friend_invites`、`internal.friend_invite_attempts`（開 RLS、不在 API 開放的 schema）
  - 17 支 `security definer` 函式，以 `auth.uid()` 限定只能操作自己的資料；隱藏的展示項目對應的欄位不會出現在回傳裡（NFR-FRND-01），不是只靠前端藏
  - 輸入邀請碼的失敗不丟例外而是回傳原因，這樣「錯誤次數」的紀錄不會被回滾
- **API**（Edge Function `api`）：`/api/v1/friends` 16 條路由（好友與黑名單列表、邀請碼取得／產生／關閉／輸入、移除、封鎖、移出黑名單、備註、最愛、催運動、取走提醒、個人狀態讀取與儲存、我的數值）；登入後的請求順手更新最後上線時間
- **錯誤碼**：`invite_invalid`、`invite_self`、`already_friend`、`blocked_by_me`、`friend_limit_reached`（`src/types/api/errors.ts` 與 `supabase/functions/_shared/errors.ts`）；`friend_nudge` 通知類型與預設偏好
- **前端改接**：新增 `src/features/friend/api.http.ts`，`friendApi` 改指向它，後端錯誤碼對應回畫面已有的失敗原因；測試預設仍用範例版（`src/test/setup.ts`）

### 暫定項目（規格沒寫）

- 邀請碼 8 碼、單次使用、30 分鐘有效、以明文儲存（只有 30 分鐘壽命且要能讓本人再看到；防暴力猜碼靠錯誤次數限制）
- 輸錯邀請碼 10 分鐘內最多 5 次，第 6 次起暫時不能再試（回 `rate_limited`）
- 好友上限雙方各 50 位；備註 20 字
- 催運動一天一次，以**發送者**的當地日期為準；對方已封鎖我、今天已運動或關了這類通知時不發通知，但對我一律回 `sent`，不洩漏對方狀態
- 對方把我封鎖時，我輸入對方的碼一律當成無效
- 造型讀角色系統（#142）的 `character_looks`，沒存過是預設色、不佩戴；服裝數量為擁有的服飾（`user_accessories`）件數，不含顏色
- 最後上線時間 5 分鐘內不重複寫入；回傳只給區間（今天／3 天內／更久／從沒上線），依「看的人」的時區換算
- 展示的背景時段、徽章展示最多 5 枚且必須是自己已取得的徽章

## Non-Goals

- 通知中心的呈現與推播（另案）
- 舊資料清理排程（錯誤次數紀錄、已顯示的催運動紀錄）：這次不做，另開一項
- 不更新規格（PR #223 另外處理；暫定項目合併前要補回規格）

## Impact

- 影響檔案：`supabase/migrations/20261224010000_create_friends.sql`（新增）、`supabase/functions/api/routes/friends.ts`、`supabase/functions/api/services/friends.ts`（新增）、`supabase/functions/api/app.ts`、`supabase/functions/api/session.ts`、`supabase/functions/api/openapi.test.ts`、`supabase/functions/_shared/errors.ts`、`supabase/functions/_shared/notify.ts`、`supabase/tests/friends.test.ts`（新增）、`src/types/api/errors.ts`、`src/types/enums.ts`、`src/features/friend/api.ts`、`src/features/friend/api.http.ts`、`src/features/friend/api.http.test.ts`、`src/test/setup.ts`
- 部署：合併進 `dev` 後由 GitHub Actions 的 Deploy dev 自動執行 `db push` 與 `functions deploy api`；已推到 dev 專案的 migration 不能再改，所以必須先在驗證用專案確認
- 風險：
  - 這份 migration 要排在角色系統 migration（`20261223030000`）之後，造型與服裝數量才讀得到資料表
  - migration 與資料庫測試尚未完整驗證：目前只在驗證專案手動貼上並試過產生邀請碼、輸入邀請碼、好友列表、催運動兩次與通知寫入；`supabase/tests/friends.test.ts` 還沒執行
  - 前端 `friendApi` 已改接後端，後端沒部署前好友頁會顯示載入失敗
  - 這條分支接在 #230（`feat/220-friends`）之後，合併順序是 #230 先、本 change 後
- Affected specs: none
