## 1. 開發環境

- [x] 1.1 由使用者在 Supabase 後台建立 dev 專案與驗證用專案（同一區域），dev 專案關閉「註冊需驗證 email」，並把兩個專案的 Project ref 告訴實作者（不提供任何 key），落實「開發與測試連共用的雲端專案，測試全部用 Vitest」。完成條件：使用者確認兩個專案已建立，Project ref 記錄在 design.md 該段。
- [x] 1.2 [after: 1.1] 用 `npx supabase@<固定版本> init` 建立 `supabase/config.toml`，再用 `npx supabase@<固定版本> link --project-ref <驗證用專案>` 連結驗證用專案；`dev` 目前沒有 package.json，CLI 先用固定版本的 npx 執行，3.2 再改成 devDependency。完成條件：`supabase/config.toml` 存在，`npx supabase@<固定版本> migration list --remote` 能連上驗證用專案，使用的版本記錄在 design.md。
- [x] 1.3 [after: 1.2] 實測沒有 Docker 的電腦能否用 `supabase functions serve` 在本機執行 Edge Function。完成條件：結果寫進 design.md「開發與測試連共用的雲端專案」段；不能時寫明端點測試改為部署到 dev 專案後再測。

## 2. 建立資料表

各任務的 migration 都推到驗證用專案，用 `npx supabase@3.2.0 db reset --remote` 重設後從頭套用確認（CLI 3.x 預設對本機資料庫操作，對已連結的專案要加 `--remote`）。

- [x] 2.1 [after: 1.2] 新增 migration 建立 `public.profiles`，落實「會員資料拆成 Supabase Auth 與 profiles 表」：主鍵參照 `auth.users.id` 並連帶刪除，欄位依 01-member/README.md 的 User 表（不含 email、passwordHash），套用「時間欄位用 timestamptz」「資料庫欄位用 snake_case，前端型別用規格的 camelCase」「列舉值用 text 加 check 限制，前端用 Zod 定義」。NFR-COM-10 檢查項：`timezone` 存 IANA 名稱、時間欄位為 `timestamptz`。完成條件：驗證用專案重設成功，`profiles` 欄位與型別和規格表逐列對得上。
- [x] 2.2 [after: 2.1] 新增 migration 建立 `public.activities`（不含 effort，另加整數 `version` 欄位）、`public.activity_tracks`、`public.activity_edits`，落實「軌跡點存成 activity_tracks 表的欄式 JSON」；欄位依 02-activity/README.md 的 Activity、TrackPoint 與 04-record-edit/record-edit.md 的 ActivityEdit。NFR-COM-10 檢查項：`local_date` 為 `date`、`started_at`／`ended_at` 為 `timestamptz`。完成條件：驗證用專案重設成功，三張表欄位與規格表對得上，`activities` 沒有 effort 欄位。
- [x] 2.3 [after: 2.2] 新增 migration 建立 `internal` schema、`public.effort_snapshots`、`public.segments`、`public.daily_summaries`，以及 `internal.param_sets`、`internal.activity_efforts`、`internal.snapshot_efforts`、`internal.segment_efforts`、`internal.daily_effort_summaries`，落實「努力值欄位放在前端讀不到的 internal schema」：明確撤銷 anon、authenticated 對 `internal` 的 usage，只授權給 service_role。完成條件：驗證用專案重設成功；`has_schema_privilege('authenticated', 'internal', 'usage')` 為 false；public 這三張表沒有 effort、coef、effort_raw、effort_counted 等欄位。
- [x] 2.4 [after: 2.1] 新增 migration 建立 `public.notifications`、`public.notification_prefs`、`public.badges`、`public.user_badges`、`public.badge_grant_logs`，欄位依 05-notification/notification.md 與 06-badge/badge.md 的資料模型；`quiet_start`／`quiet_end` 為 `time`。完成條件：驗證用專案重設成功，五張表欄位與規格表對得上。
- [x] 2.5 [after: 2.3, 2.4] 新增 migration 為所有 public 使用者資料表開啟 RLS 並加政策，落實「Users can only access their own data」與「前端直接寫入只限個人設定，紀錄寫入一律走端點」：只開讀自己的列；可直接寫的只有自己的 `profiles`、`notification_prefs` 與 `notifications.read_at`；`badges` 只讓登入者讀 `status = 'active'` 的列；`badge_grant_logs` 前端不可讀寫。完成條件：`select tablename, rowsecurity from pg_tables where schemaname = 'public'` 每列為 true，並由 4.1 的測試驗證。
- [x] 2.6 [after: 2.3] 在 `supabase/seed.sql` 新增 `internal.param_sets` 初版一列（version 格式如 `2026-12-02.1`），`params` 收錄 calories.md 的 MET 表、effort.md 的強度係數表、02-activity/README.md「參數」段的全部數值（FR-KCAL-06）。完成條件：驗證用專案重設後查詢該列，`params` 每個值與規格表逐項比對一致。

## 3. 前端專案與測試基礎（等 PR #17、#18 合併後）

- [x] 3.1 [after: 1.2] 等 PR #17、#18 合併進 `dev` 後，把 `build/21-supabase-schema` rebase 到最新 `dev`，取得 Vite 專案、Vitest 與確定的技術選型。完成條件：`git log` 包含兩個 PR 的 commit，`npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test` 通過。
- [x] 3.2 [after: 3.1] 安裝 `@supabase/supabase-js`、`zod` 與 `supabase`（CLI，devDependency，版本與 1.2 相同；使用者已同意）；新增 `src/lib/supabase.ts` 讀取 `VITE_SUPABASE_URL`、`VITE_SUPABASE_ANON_KEY` 並匯出 client 與 `toApiError`（react-patterns.md「API 與資料」）；`.env.example` 維持只有前端變數，另加值留空的 `.env.test.example` 列出 `test:db` 的變數；確認 `.env.local`、`.env.test.local` 不進版控。完成條件：`npm run typecheck` 通過，`npx supabase --version` 與 1.2 記錄的版本相同，`git status` 看不到任何含金鑰的檔案。
- [x] 3.3 [after: 3.2] 新增 `vitest.db.config.ts` 與 `npm run test:db`（node 環境、只收 `supabase/tests/**/*.test.ts`、讀 `.env.test.local`），並讓 `npm run test` 不收這些檔案；新增測試共用工具，落實「開發與測試連共用的雲端專案，測試全部用 Vitest」的測試隔離：用隨機 email 建立測試帳號並以前端金鑰登入，測試結束時用 service role 刪除帳號與其資料。完成條件：`npm run test:db` 中 `test user helper creates and deletes an isolated account` 通過，執行後 dev 專案沒有留下測試帳號；`npm run test` 不執行 `supabase/tests/` 的檔案。
- [x] 3.4 [after: 3.1] 新增 `src/types/enums.ts`，落實「列舉值用 text 加 check 限制，前端用 Zod 定義」：用 Zod 定義 migration 中每個 check 的值並以 `z.infer` 匯出型別；測試解析 `supabase/migrations/` 的 check 值逐一比對（不連資料庫）；實測 `supabase/functions/` 能否匯入這個檔案並成功部署，不能時改放 `supabase/functions/_shared/` 由前端匯入。完成條件：Vitest 測試 `enum schemas match the database check values` 比對每個 check 的值通過，實測結果寫進 design.md 該段。

## 4. 資料權限測試

- [x] 4.1 [after: 2.5, 3.3] 新增 Vitest 測試 `AC-DTL-04 account A cannot read account B's data`，驗證「Users can only access their own data」：建立帳號 A、B，以 A 的前端 session 查 spec 範例表中的每張表，B 的列都回傳 0 列且沒有錯誤。完成條件：`npm run test:db` 中此測試通過。
- [x] 4.2 [after: 2.5, 3.3] 新增 Vitest 測試 `AC-EFF-05 frontend credentials cannot read effort values`，驗證「Effort values are not readable with frontend credentials」：擁有者以前端 session 讀 `activities`、`effort_snapshots`、`segments`、`daily_summaries` 不含任何 effort 相關欄位，指定 effort 欄位或 `internal` 的表都得到錯誤。完成條件：`npm run test:db` 中此測試通過。

## 5. 計算介面與交易寫入

- [x] 5.1 [after: 3.4] 在 `supabase/functions/_shared/` 建立計算模組介面與暫時實作，落實「計算模組先定介面並放暫時實作」：`computeActivity` 回傳固定值、`evaluateBadges` 回傳空陣列，型別涵蓋 EffortSnapshot 與 Segment 的全部欄位；模組不使用 Deno 專屬 API，並設定讓 Vitest 能 import。完成條件：Vitest 測試 `computeActivity stub returns a complete ComputationResult` 通過，`npm run typecheck` 通過。
- [x] 5.2 [after: 2.6, 3.3] 新增 Postgres function `get_compute_context(user_id, local_date)`，落實「努力值欄位放在前端讀不到的 internal schema」中後台讀取的部分：回傳目前 ParamSet 版本與參數、該使用者當日每筆紀錄的努力值欄位，只授權給 service_role。完成條件：`npm run test:db` 中的測試驗證 authenticated 呼叫得到權限錯誤，service role 呼叫取得 seed 的 ParamSet。
- [x] 5.3 [after: 2.6, 3.3, 5.1] 新增 Postgres function `save_activity_results`，落實「計算放在 Edge Function，交易寫入交給 Postgres function」：在單一交易內寫入 activities、activity_tracks、effort_snapshots、segments、daily_summaries 與 internal 的努力值表，只授權給 service_role。完成條件：`npm run test:db` 中的測試驗證 authenticated 呼叫得到權限錯誤，且寫入中途失敗時沒有任何表留下資料。
- [x] 5.4 [after: 5.2, 5.3] 實作 `recomputeDay`，落實「編修、隱藏、取消隱藏、刪除、還原都重算當日後續紀錄」：用 `get_compute_context` 取得資料，依開始時間排序當日未隱藏、未刪除的紀錄，逐筆呼叫 `computeActivity`，為每筆寫入 reason 為 recompute 的新快照並更新 DailySummary（FR-EFF-04）；開始時間跨日時兩天都重算。完成條件：Vitest 測試 `recomputeDay writes recompute snapshots in start-time order` 與 `recomputeDay recomputes both days when the start time moves across days` 通過。

## 6. 後端端點

- [x] 6.1 [after: 5.1] 建立端點共用的登入檢查與錯誤回應，落實「端點錯誤格式統一」：沒有登入回傳 `unauthorized`，其他錯誤依 design.md 錯誤代碼表回傳 `{ "error": { "code" } }` 與對應 HTTP 狀態。完成條件：Vitest 測試 `error response uses the design error code table` 通過。
- [x] 6.2 [after: 1.3, 5.4, 6.1] 實作 Edge Function `activities-create-manual`，落實「Activity write endpoints validate input and reject invalid records」：驗證欄位、未滿 10 分鐘回傳 `duration_too_short`、計算後呼叫 `save_activity_results` 與 `evaluateBadges`，回應包含 brokenRecords（FR-TRD-05）。完成條件：端點測試 `AC-REC-02` 與 `AC-TRD-04` 通過（依 1.3 結果在本機或 dev 專案執行）。
- [x] 6.3 [after: 6.2] 實測 GPX 上傳到 Edge Function 的大小與時間（NFR-REC-01），並查 `pg_column_size(points)` 記錄軌跡實際大小；依實測結果（寫入大軌跡超過預設 8 秒查詢時限）新增 migration，把 `service_role` 的 `statement_timeout` 設為 60 秒，落實 design.md「GPX 匯入不用 XML 套件，實測上傳大小與時間」的決定（不改成先上傳 Supabase Storage）。完成條件：查詢 `pg_roles` 顯示 service_role 的 `statement_timeout=60s`；約 16 MB（168,000 點）的 GPX 經由部署在 dev 專案的 `activities-import-gpx` 回傳 200；量測結果與耗時寫進 design.md。
- [x] 6.4 [after: 6.3] 實作 Edge Function `activities-import-gpx`，落實「GPX import preserves the file time range and warns about duplicates」與檔案驗證：只接受 20 MB 以內的 GPX、拒絕含 DOCTYPE 或外部實體參照的檔案（NFR-REC-03）、時間重疊且未帶確認旗標時回傳 `possible_duplicate`。完成條件：端點測試 `AC-REC-03`、`AC-REC-04`、`AC-REC-06` 通過。
- [x] 6.5 [after: 6.2] 實作 Edge Function `activities-update`，落實「Activity edits are validated, logged and recomputed」與「用 version 欄位防止併發覆蓋」：限制可改欄位、寫入 ActivityEdit、重算本筆與當日後續紀錄、更新 DailySummary、呼叫 `evaluateBadges`、版本不符回傳 `conflict`。完成條件：端點測試 `AC-EDIT-01`、`AC-EDIT-02`、`AC-EDIT-03`、`AC-EDIT-04`、`AC-EDIT-08` 通過。
- [x] 6.6 [after: 6.5] 實作 Edge Function `activities-set-state`，落實「Hide, delete and restore keep aggregates consistent」與「編修、隱藏、取消隱藏、刪除、還原都重算當日後續紀錄」：hide、unhide、delete、restore 都更新狀態、用 `recomputeDay` 重算當日後續紀錄並更新 DailySummary，刪除滿 30 天回傳 `not_found`。完成條件：端點測試 `AC-EFF-04`（含 spec 範例表的四種操作）、`AC-EDIT-05`、`AC-EDIT-06`、`AC-EDIT-07` 通過。
- [x] 6.7 [after: 2.5, 3.3] 新增 Postgres function `get_trend_summary`、`get_weekly_kcal`、`get_personal_records`，落實「Trend endpoints return period totals, weekly kcal and personal records」與「趨勢與個人紀錄用 Postgres function 即時查詢」：只查 `auth.uid()` 的資料、排除隱藏與已刪除紀錄、週為週一至週日。NFR-COM-10 檢查項：期間依使用者時區的 `local_date` 劃分。完成條件：`npm run test:db` 中的測試 `AC-TRD-01`、`AC-TRD-02`、`AC-TRD-03`、`AC-TRD-05`、`AC-TRD-06`、`AC-TRD-07` 通過。
- [x] 6.8 [after: 1.3, 6.1] 實作 Edge Function `account-delete` 與 Postgres function `cancel_account_deletion`，落實「Account deletion endpoints verify the password and allow cancelling」：密碼錯誤回傳 `invalid_password`，正確時設定 `deletion_requested_at` 並登出該使用者所有 session；取消時清除 `deletion_requested_at`。完成條件：端點測試 `AC-ACC-04` 與 `AC-ACC-05` 通過。

## 7. 收尾檢查

- [x] 7.1 [after: 4.1, 4.2, 6.4, 6.6, 6.7, 6.8] 確認 migration 可在乾淨的資料庫從頭跑完：在驗證用專案執行 `npx supabase db reset --remote`，重新套用全部 migration 與 seed，再對驗證用專案跑全部測試。完成條件：重設、`npm run test` 與 `npm run test:db`（指向驗證用專案）都沒有錯誤。
- [ ] 7.2 [after: 7.1] 撰寫連線說明：取得 dev 專案金鑰並填 `.env.local`、連結專案、只在 PR 合併後由一位組員 `db push` 的流程、驗證用專案的用途、部署 Edge Function、跑測試的步驟，並列出各端點與錯誤代碼給前端 issue 參考。完成條件：一位組員照說明在自己的電腦連上 dev 資料庫並跑過全部測試。
- [ ] 7.3 [after: 7.2] 最終檢查。完成條件：`npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test`、`npm run test:db` 通過。

## 8. 規格差異回報

- [ ] 8.1 用 `/create-issue` 開一張 docs(common) issue（建立前先取得使用者同意），記錄 design.md Open Questions「規格差異」的每一項。完成條件：issue 已建立，並在本 change 的 PR 說明中連結。
