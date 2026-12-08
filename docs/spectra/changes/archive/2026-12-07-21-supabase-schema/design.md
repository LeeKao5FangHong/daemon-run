## Context

- 後端採 Supabase（Auth、資料庫、儲存），前端透過各功能的 `api.ts` 介面存取（#16，PR #17 已合併）。react-patterns.md 原本讓實作放在 `api.supabase.ts` 直接用 supabase-js，並預留「換成自建後端時改用 `api.http.ts` 與 `lib/apiClient.ts`」。2026-12-05 使用者決定前端一律呼叫自訂的 `/api/v1` API，所以直接採用 `api.http.ts` 這條路。
- PR #17、#18 已合併，本分支已 rebase；資料表、資料庫函式與 5 支寫入端點已完成（任務 1–6）。
- 各實體欄位以 docs/specs 各模組的資料模型表為準：01-member/README.md、02-activity/README.md、03-record-view/README.md、04-record-edit/record-edit.md、05-notification/notification.md、06-badge/badge.md；實體關聯與 ParamSet 見 shared/data-conventions.md。
- 技術選擇已全部和使用者確認（原 Q1–Q7）。Open Questions 只剩要另開 PR 回報的規格差異。
- 團隊沒有使用 Docker，開發與測試都連共用的雲端 Supabase 專案。

## Goals / Non-Goals

**Goals:**

- 一次建好 MVP 全部資料表，migration 能在乾淨的資料庫從頭跑完。
- 每張使用者資料表都有 RLS，帳號 A 查不到帳號 B 的任何資料（NFR-COM-02、NFR-COM-03）。
- 前端金鑰查不到任何努力值欄位（FR-EFF-05）。
- ParamSet 有初版 seed，數值與 docs/specs 的參數表一致（FR-KCAL-06）。
- 完成紀錄寫入、趨勢讀取、帳號刪除的後端端點，錯誤代碼統一，前端各功能可以直接串接。
- 前端需要的每個操作（含讀取與登入）都有 `/api/v1` 下的端點，請求與回應格式都列在 Swagger UI，前端不必知道 Supabase 的網址、表名或查詢語法。
- 登入憑證存在 HttpOnly、Secure Cookie（NFR-AUTH-04），前端 JavaScript 讀不到。
- 計算模組介面定好，#29、#38 只要填入實作，不必改端點。
- 組員照說明能連到 dev 資料庫，金鑰不進版控。

**Non-Goals:**

- 熱量與努力值的計算公式（kcalCalculator、區段切分、強度係數、軟上限）：屬於 #29。本 change 只放回傳固定值的暫時實作。
- 徽章的判斷與發放規則：屬於 #38。本 change 只在端點預留呼叫點，暫時實作不發放任何徽章。
- 各功能前端的 `api.ts`、`api.http.ts`、Hook 與畫面：屬於各前端 issue。本 change 只提供 `src/lib/apiClient.ts` 與共用型別。
- 產生通知、Email 寄送（含帳號安全通知信 FR-AUTH-10、每週摘要）：屬於 #37、#40。本 change 只提供通知的讀取、標為已讀與設定 API。
- Email 驗證信與重寄（FR-AUTH-03、AC-AUTH-05、06）：規格要求「未驗證也能照常使用」，Supabase Auth 開啟驗證時未驗證帳號無法登入、關閉驗證時又不寄信，兩者都不符合。做法待決定（見 Open Questions），本 change 不做。 寄信服務打算採用 Resend 或 Postmark（2026-12-05，尚未選定）。
- 徽章進度的計算：屬於 #38。徽章列表 API 先回傳 `progress: null`。
- 正式環境的部署設定（`vercel.json`、網域、正式 Supabase 專案）：部署平台仍待團隊確認，本 change 只在 README 寫轉發設定範例。
- Prisma：不導入（2026-12-05 使用者決定）。
- 軟刪除 30 天後永久刪除、帳號待刪除期滿後永久刪除（AC-ACC-06）、通知 90 天後清除的排程：屬於 #36、#37、#39。
- 期間限定徽章、徽章管理後台、裝置管理、Google／Apple 登入：規格標為「後續」或「待決定」。
- 隱藏、刪除、還原加上時間限制：使用者討論過，不做。
- 凍結已結算的努力值：要做，但不在本 change。需求先加進 docs/specs，再另開 issue；屆時在 `recomputeDay` 加凍結判斷，並另開 migration 加欄位（例如 `internal.daily_effort_summaries.frozen_at`）。
- 開放努力值給前端：FR-EFF-05 不允許；日後要開放時先改 docs/specs，再加讀取函式。
- 修改 docs/specs：規格差異另開 PR。

## Decisions

### 時間欄位用 timestamptz

狀態：已確認。

所有時間點欄位在資料庫用 `timestamptz`，以 UTC 儲存，欄位名稱以 `_at` 結尾；`/api/v1` 的請求與回應一律用 epoch 毫秒，由 API 轉換，前端型別仍是 `number`。`localDate` 用 `date`，`quietStart`／`quietEnd` 用 `time`。

替代方案：`bigint` 存 epoch 毫秒。與規格字面一致，但 SQL 裡做日期運算、時區換算與排程都要自己換算。

### 計算放在 Edge Function，交易寫入交給 Postgres function

狀態：已確認（原 Q1，做法 C）。

寫入紀錄的端點都是 Edge Function：解析輸入（含 GPX）、呼叫純 TypeScript 計算模組，最後用 service role 呼叫一支 Postgres function `save_activity_results`，在單一交易內寫入 activities、activity_tracks、effort_snapshots、segments、daily_summaries 與 internal 的努力值表。這支函式只授權給 service_role，不授權給 anon、authenticated。

替代方案：
- 全部寫成 Postgres function：交易簡單，但 GPX 解析在 SQL 很難寫，計算邏輯也無法用 Vitest 測。
- 只用 Edge Function 分次寫入：寫到一半失敗會留下不完整的資料。

### 計算模組先定介面並放暫時實作

狀態：已確認（計算留在 #29、徽章留在 #38）。

`supabase/functions/_shared/` 下定義兩個介面與暫時實作：
- `computeActivity(input, params, dayContext) → ComputationResult`：輸入一筆紀錄的欄位與軌跡、ParamSet、當日在這筆之前已累計的努力值；輸出 kcal、kcalByMet、區段、intensityMinutes 與努力值各欄位。暫時實作回傳固定值（例如每分鐘 5 大卡、努力值 0），讓端點可以被測試；#29 換成真正的公式。
- `evaluateBadges(userId, activityId) → BadgeGrant[]`：暫時實作回傳空陣列；#38 換成真正的規則。
- `recomputeDay(userId, localDate)`（規格元件表的後端模組）在本 change 完成：透過 `get_compute_context` 取得 ParamSet 與當日資料，依開始時間排序當日未隱藏、未刪除的紀錄，逐筆呼叫 `computeActivity`、寫入 reason 為 recompute 的新快照，並更新 DailySummary。改了開始時間而跨日時，兩天都要重算（record-edit.md「重算與編修紀錄」）。

計算模組寫成不依賴 Deno 專屬 API 的純 TypeScript，讓 `src/` 的 Vitest 也能直接 import 測試。

### 編修、隱藏、取消隱藏、刪除、還原都重算當日後續紀錄

狀態：已確認（原 Q7）。

每日努力值的軟上限依「當日在這筆之前已累計的努力值」計算，所以任何讓一筆紀錄進入或離開當日累計的操作，都要用 `recomputeDay` 重算當日後續紀錄並更新 DailySummary。FR-EFF-04 只寫了編修、隱藏與刪除；取消隱藏與還原也照做，否則「先隱藏較早的紀錄、讓後面拿到較多努力值、再取消隱藏」會讓當日總和超過軟上限。

不加時間限制：只要每次狀態變更都重算，結果和操作順序、時間無關，時間限制擋不住上述情況，反而會違反「可隨時取消隱藏」與「30 天內可還原」（FR-EDIT-07、08）。

### 端點錯誤格式統一

狀態：本 change 決定。

所有端點失敗時回傳 HTTP 狀態碼與 `{ "error": { "code": string } }`。前端的 `ApiError`（react-patterns.md）以 `code` 對應訊息 key。本 change 使用的代碼：

| code | HTTP | 情況 |
| --- | --- | --- |
| duration_too_short | 422 | 時長未滿 10 分鐘 |
| invalid_file_type | 422 | 上傳的不是 GPX |
| invalid_gpx | 422 | GPX 毀損或含外部實體參照 |
| file_too_large | 413 | 檔案超過 20 MB |
| possible_duplicate | 409 | 匯入時間與既有紀錄重疊，未帶確認旗標 |
| field_read_only | 422 | 非手動紀錄修改距離、爬升、時間 |
| conflict | 409 | 依據的版本已過期 |
| not_found | 404 | 紀錄不存在、不屬於本人，或刪除已滿 30 天 |
| invalid_password | 401 | 刪除帳號、修改 Email 或密碼時，目前密碼錯誤 |
| unauthorized | 401 | 沒有登入，或登入憑證無法換新 |
| invalid_request | 400 | 請求格式錯誤或缺少必填欄位（前端表單已先驗證，正常操作不會出現） |
| invalid_credentials | 401 | 登入時 Email 或密碼不正確（不區分是哪一個，NFR-AUTH-02） |
| account_locked | 429 | 連續 5 次登入失敗，15 分鐘內不可登入（NFR-AUTH-03） |
| email_taken | 409 | 註冊或修改 Email 時，該 Email 已有帳號（FR-AUTH-04） |
| reset_link_invalid | 410 | 重設密碼連結已過期或已使用（AC-AUTH-12） |
| csrf_rejected | 403 | 用 Cookie 登入的寫入請求缺少 `X-Requested-With` 標頭 |
| rate_limited | 429 | Supabase Auth 的頻率限制（登入、註冊、確認密碼、換新憑證時），不算密碼錯誤，也不計入鎖定次數 |

2026-12-05 起最後六列由 `/api/v1` 的登入相關端點新增；錯誤格式不變。`rate_limited` 是實作時實測到 Supabase 的頻率限制後加上的（見 Risks）。

### 用 version 欄位防止併發覆蓋

狀態：為滿足 NFR-EDIT-02 新增的欄位，需回報規格。

`activities` 新增整數欄位 `version`，每次寫入加 1。編修、隱藏、刪除、還原的請求都要帶上讀到的 `version`；與資料庫不同時回傳 `conflict`，不寫入。

替代方案：比對 `edited_at`。手動紀錄未編輯時為 null，無法區分。

### 趨勢與個人紀錄用 Postgres function 即時查詢

狀態：依 03-record-view/README.md「個人紀錄、連續運動週數在 MVP 由查詢即時計算」。

新增三支只讀的 Postgres function，授權給 authenticated，函式內只查 `auth.uid()` 的資料：`get_trend_summary(period, anchor_date)`（本期與上期總量）、`get_weekly_kcal(from_date, to_date)`（每週各類型熱量）、`get_personal_records()`（最長距離、最長時間、最大爬升、最快 5 公里跑步、目前與最長連續週數）。週以週一至週日計，日期依使用者時區的 `local_date`。

### 會員資料拆成 Supabase Auth 與 profiles 表

狀態：依 #16 採用 Supabase Auth 而來。

User 的 email、emailVerifiedAt、passwordHash 由 `auth.users` 管理，UserSession 由 Supabase Auth 的 session 管理，不另建表。其餘欄位放在 `public.profiles`，主鍵 `id` 參照 `auth.users.id`，刪除帳號時連帶刪除。

### 努力值欄位放在前端讀不到的 internal schema

狀態：已確認（原 Q2）。

建立 `internal` schema，不加入 API 對外開放的 schema 清單，也不授權給 anon、authenticated。努力值欄位從原表拆出，以相同主鍵放進 `internal`：

| 原實體 | public 表（前端可讀） | internal 表（只有後台） |
| --- | --- | --- |
| Activity | activities（不含 effort） | activity_efforts（activity_id, effort） |
| EffortSnapshot | effort_snapshots（不含努力值欄位） | snapshot_efforts（snapshot_id, effort_from_segments, ascent_bonus, effort_raw, daily_effort_before, effort_final） |
| Segment | segments（不含 coef、effort） | segment_efforts（snapshot_id, idx, coef, effort） |
| DailySummary | daily_summaries（不含努力值） | daily_effort_summaries（user_id, local_date, effort_raw, effort_counted） |
| ParamSet | — | param_sets（含強度係數表等努力值參數） |

Edge Function 透過 API 只能讀到對外開放的 schema，所以另加一支只授權給 service_role 的 Postgres function `get_compute_context(user_id, local_date)`，回傳目前的 ParamSet 版本與參數，以及該使用者當日每筆紀錄的努力值欄位，供 `computeActivity` 與 `recomputeDay` 使用。紀錄本身與軌跡在 public，service role 直接查表。寫入走 `save_activity_results`。

替代方案：
- 同表用欄位權限撤銷 SELECT：前端不能寫 `select('*')`，每加一欄都要記得撤權。
- 用 view 只露出前端欄位：每張表多一個 view，RLS 要再確認一次。
- 在 public 另建努力值表並撤銷前端權限、開 RLS 不寫 policy：後台可直接讀，不必寫 `get_compute_context`；但只要有人照其他表補上「讀自己的資料」policy 就會外流。
日後若規格開放部分努力值給前端，加一支只回傳指定欄位的讀取函式即可，不必搬表。

### 軌跡點存成 activity_tracks 表的欄式 JSON

狀態：已確認（原 Q3）。

整條軌跡存成一份欄式 JSON（`{ t: [], lat: [], lon: [], altM: [], hAccM: [], vAccM: [], speedMps: [] }`），放在 `activity_tracks(activity_id 主鍵, points jsonb)`，與 `activities` 分表，一筆紀錄一列。MVP 只在匯入時整條寫入、重算時整條讀出；詳情頁的明細來自 segments，不讀軌跡。這樣能和其他表一起放進 `save_activity_results` 的交易，並沿用 RLS 與連帶刪除。

一小時軌跡（3,601 點）實測：JSON 文字 202,520 bytes，`pg_column_size(points)` 為 28,463 bytes（資料庫自動壓縮）。

替代方案：
- 一個點一列：MVP 用不到逐點查詢，資料列最多、寫入最慢。
- Supabase Storage 檔案：不能和資料庫寫入放在同一個交易，要另管權限與孤兒檔案。資料量變大時再把舊軌跡搬過去。
- PostGIS 路線：做路線地圖或「分享時隱藏起訖點」時再加一欄，不取代 JSON。
- 壓縮的二進位欄位：最省空間，但要自寫編碼，資料庫裡看不懂內容。

### GPX 匯入不用 XML 套件，實測上傳大小與時間

狀態：已確認（6.3 實測後由使用者選定放寬 service_role 查詢時限）。

解析：`supabase/functions/_shared/gpx.ts` 只掃描 `<trkpt>` 的經緯度、`<ele>` 與 `<time>`，遇到 `<!DOCTYPE` 或 `<!ENTITY` 直接回傳 `invalid_gpx`，所以不會解析外部實體（NFR-REC-03），也不必新增 XML 套件。不是以 `<` 開頭的內容回傳 `invalid_file_type`；沒有 `</gpx>` 結尾（例如檔案被截斷）回傳 `invalid_gpx`。

端點測試方式：每個端點的處理邏輯寫在 `handler.ts`，`index.ts` 只用 `Deno.serve` 包一層。`npm run test:db` 在 Node 直接執行 `handler.ts` 並連 dev 專案，與部署後走同一段程式，所以端點測試不必每次部署；部署後另做一次實際呼叫確認。

實測（2026-12-03，dev 專案，從台灣上傳，每秒一點的跑步軌跡）：

| 檔案 | 結果 | 從上傳到回應 |
| --- | --- | --- |
| 1 小時（0.35 MB） | 200 | 冷啟動 3.3 秒；之後 0.5、0.6、1.4 秒 |
| 5 MB | 200 | 1.9 秒 |
| 10 MB | 200 | 4.9 秒 |
| 16.2 MB | 500（端點捕捉到的例外） | 13 秒 |

NFR-REC-01（1 小時軌跡 3 秒內）在暖機後符合，冷啟動略超過。

16.2 MB 失敗的原因：dev 專案後台的函式 log 是 `57014 canceling statement due to statement timeout`。逾時的是最後一步 `save_activity_results` 寫入軌跡，不是 Edge Function 的上傳或 CPU 限制。`service_role` 沒有自己的查詢時限，經由 API 呼叫時沿用 `authenticator` 的 `statement_timeout=8s`（`authenticated` 也是 8s、`anon` 3s）。單獨量測 `save_activity_results`（從台灣呼叫 dev 專案）：

| 軌跡點數 | 寫入資料量 | 耗時 |
| --- | --- | --- |
| 3,601 | 0.2 MB | 0.65 秒 |
| 52,000 | 2.4 MB | 2.4 秒 |
| 104,000 | 4.9 MB | 8.3 秒（通過） |
| 168,000 | 7.9 MB | 逾時 |

決定（取代原本「超過限制時改為先上傳 Supabase Storage 再解析」的備案）：維持 FR-REC-02 的 20 MB 上限，新增 migration 把 `service_role` 的 `statement_timeout` 設為 60 秒。Storage 解決不了寫入逾時（軌跡最後仍要寫進資料庫），所以不做。實測（2026-12-04，60 秒時限，經由部署在 dev 專案的 `activities-import-gpx`）：16.2 MB（168,000 點）200、29 秒；19.9 MB（207,000 點）200、31 秒。超大檔從上傳到完成約 30 秒；前端要在大檔時提示使用者，這屬於 GPX 匯入前端的 issue，不在本 change，會在該 issue 留言提出。

替代方案：
- 減少寫入量（軌跡另傳一個參數、時間改存相對秒數）：能縮短所有大小的寫入時間，但不保證 20 MB 在 8 秒內，留到有效能需求時再做。
- 調低規格上限或超過點數時抽稀：要先改 docs/specs，屬於產品決定。
- 只給 service_role 60 秒的代價：後台的查詢不再被 8 秒擋下；service_role 只有 Edge Function 使用，前端的 anon、authenticated 時限不變。


### 資料庫欄位用 snake_case，前端型別用規格的 camelCase

狀態：已確認（原 Q4）。

資料庫欄位用 snake_case 並保留單位（`distance_m`、`moving_sec`、`avg_speed_mps`），表名用複數 snake_case。`api` 函式查表時在 select 中直接改名（例如 `.select('id, distanceM:distance_m')`）取得 camelCase；Postgres function 的回應以 camelCase 鍵名組 JSON。不另裝轉換套件。

替代方案：加引號的 camelCase 欄位名，migration、RLS、函式與測試的每個欄位都要加引號，忘了就報「欄位不存在」；前端也用 snake_case，會和規格與 glossary 的名稱對不上。

### 列舉值用 text 加 check 限制，前端用 Zod 定義

狀態：已確認（原 Q5）。

列舉欄位（紀錄類型、來源、快照原因、通知類型等）用 `text` 加 `check (col in (...))`，之後加值或刪值都只要改 check。前端在 `src/types/enums.ts` 用 Zod 定義同一組值（例如 `activityTypeSchema = z.enum(['walk', 'run', 'ride'])`），型別用 `z.infer` 推導，表單與 API 回應共用。

Edge Function 也需要同一組值，直接匯入 `src/types/enums.ts`，不另放一份。

實測（2026-12-03，CLI 3.2.0）：暫時的 `probe-enums` 函式以 `import ... from '../../../src/types/enums.ts'` 匯入，函式資料夾的 `deno.json` 把 `zod` 對應到 `npm:zod@4.6.7`（與 package.json 相同版本）。用 `supabase functions deploy --use-api` 部署到驗證用專案成功，呼叫回傳 HTTP 200 `["walk","run","ride"]`。結論：部署時會一併打包 `src/` 的檔案，Edge Function 可以直接匯入前端的定義。條件是被匯入的檔案不能用 Vite 專屬語法（`import.meta.env`、`import.meta.glob`、`?raw`）或瀏覽器 API，且每個要匯入它的函式都要在 `deno.json` 對應 `zod`。

Zod 已在 PR #17 定案（react-patterns.md「套件」）。`src/types/enums.ts` 的測試解析 `supabase/migrations/` 裡的 check 值逐一比對，不連資料庫，放在 `npm run test`。

替代方案：Postgres enum，`supabase gen types` 會直接產生聯集型別，但刪除值要重建型別；對照表加外鍵，這些值沒有其他屬性要存。

### 開發與測試連共用的雲端專案，測試全部用 Vitest

狀態：已確認（原 Q6）。

- Supabase CLI 裝成 devDependency，指令一律 `npx supabase ...`，版本由 package-lock 固定。安裝前取得使用者同意。
- 團隊不用 Docker，不跑 `supabase start`。開發與測試連共用的雲端 dev 專案（`npx supabase link`）。另開一個驗證用專案，只用來重設資料庫、從頭套用 migration 與 seed，確認可以跑完。兩個專案由使用者在 Supabase 後台建立；dev 專案關閉「註冊需驗證 email」。
  - dev 專案：daemon run，Project ref `xxvzvihyaqmjwamtwdwa`（已關閉 Confirm email）。
  - 驗證用專案：daemon run verify，Project ref `qsccqyhvgoxvnzhtsonk`。
- 共用專案上的 migration 只在 PR 合併進 `dev` 後，由一位組員執行 `npx supabase db push --remote=xxvzvihyaqmjwamtwdwa`（CLI 3.x 預設對本機資料庫操作，對雲端專案要加 `--remote`；平常連結的是驗證用專案，所以 dev 專案用 `--remote=<ref>` 指定）；開發中的 migration 先推到驗證用專案確認。
- 測試全部用 Vitest，不加 pgTAP，分成兩個指令：
  - `npm run test`：前端與純 TypeScript 的單元測試（含計算模組、`recomputeDay` 的純函式部分、列舉 schema），不連網路，符合 react-patterns.md「測試不連真正的 Supabase」。
  - `npm run test:db`：資料庫與端點的整合測試，獨立的 Vitest 設定（`vitest.db.config.ts`，node 環境），測試檔放在 `supabase/tests/`，連共用的 dev 專案。資料權限測試（AC-DTL-04、AC-EFF-05）用 supabase-js 與前端金鑰登入測試帳號，走前端實際的 API 路徑；交易回滾與函式權限用 service role 呼叫並檢查各表。
- 測試互不干擾：每個測試檔用隨機 email 建立自己的測試帳號，結束時用 service role 刪除；斷言只看自己帳號的資料，不假設資料庫是空的。
- `test:db` 讀 `.env.test.local`（`SUPABASE_URL`、`SUPABASE_ANON_KEY`、`SUPABASE_SERVICE_ROLE_KEY`），變數名稱不加 `VITE_` 前綴，Vite 不會把它們打包進前端；前端的 `.env.local` 不放 service role key。`.env.test.example` 只列變數名稱。
- Edge Function 本機執行需要 Docker（2026-12-03 實測，Supabase CLI 3.2.0）：Docker 未執行時 `supabase functions serve` 立即失敗，錯誤為 `ServeLocalDbInspectError`，CLI 提示 Docker Desktop 是本機開發的前提。因此端點測試改為以 `npx supabase functions deploy` 部署到 dev 專案，再由 Vitest 對 dev 專案的端點發 HTTP 請求；計算模組與 `recomputeDay` 是純 TypeScript，仍在本機用 Vitest 測。
- Supabase CLI 固定用 3.2.0（2026-11-16 發布）；`dev` 有 package.json 前用 `npx supabase@3.2.0`，3.2 改成 devDependency 時用同一版本。

替代方案：本機 `supabase start`，各自獨立的資料庫，但需要 Docker；pgTAP 直接在 SQL 測權限，但不在技術選型內，且只能模擬角色，不是前端實際的路徑。

### 前端直接寫入只限個人設定，紀錄寫入一律走端點

狀態：依 NFR-KCAL-01（熱量只在後端計算）而來。

RLS 只開「讀自己的資料」。前端可直接寫入的只有：`profiles`（自己那一列）、`notification_prefs`（自己那一列）、`notifications.read_at`（自己的通知）。紀錄的新增、編修、隱藏、刪除、還原一律走 Edge Function。`badges` 所有登入者可讀 `status = 'active'` 的列；`badge_grant_logs` 前端不可讀寫。

2026-12-05 起前端不再直接查表或寫入（見「前端一律呼叫 /api/v1」）。這組 RLS 政策保留不動：`api` 函式讀取與寫入個人設定時用使用者自己的 token 建立 client，仍受同一組政策限制，作為第二道防線。

### 前端一律呼叫 /api/v1，由單一 Edge Function api 提供

狀態：已確認（2026-12-05 使用者決定）。

取代（Supersedes）：Non-Goals 原本的「列表、詳情、通知、徽章列表等單表讀取：前端依 RLS 直接查表，不另寫端點」與「註冊、登入、改 Email、改密碼：直接使用 Supabase Auth」；以及「端點測試方式」中每支端點各自一個 Edge Function 的做法。

- 所有前端請求都走 `/api/v1/...`，路徑與格式由我們定義，前端不知道 Supabase 的網址、表名與查詢語法。換後端時前端不必改。
- Supabase 以函式名稱決定網址（`/functions/v1/<名稱>`），名稱不能含 `/`。所以只部署一支名為 `api` 的 Edge Function，函式收到的路徑是 `/api/v1/...`，在函式內用 Hono 依路徑分派。
- 轉發：
  - 開發：`vite.config.ts` 的 `server.proxy` 把 `/api` 轉到 `<dev 專案>/functions/v1/api`，前端與 API 同源。
  - 正式：先假設部署在 Vercel，以 rewrites 把 `/api/:path*` 轉到 `<正式專案>/functions/v1/api/:path*`（只寫在 README，不建立 `vercel.json`；部署平台仍待團隊確認）。
- `supabase/config.toml` 的 `[functions.api]` 設 `verify_jwt = false`：登入前的請求沒有 JWT，也不帶 Authorization 標頭；登入檢查由函式自己做。
- 原本 5 支函式的 `handler.ts` 邏輯搬進 `supabase/functions/api/routes/`，請求格式不變；`index.ts` 只負責 `Deno.serve(app.fetch)`。舊的 5 支函式資料夾刪除，並從 dev 專案移除部署。
- 端點測試仍在 Node 直接呼叫 Hono app 的 `app.request()`，連 dev 專案，不必先部署。
- 讀取端點用使用者 token 建立的 supabase client 查表（受 RLS 限制）；寫入紀錄仍用 service role 呼叫 `save_activity_results`；趨勢與取消刪除照舊呼叫 Postgres function。

替代方案：
- 函式名稱加版本後綴（`activities-create-manual-v1`）：版本不在路徑上，也做不到讀取與登入的自訂路徑。
- Vercel 只換網域、路徑仍是 Supabase 的：路徑與查詢語法還是 Supabase 的，Swagger 無法涵蓋。
- Prisma 管理資料表：RLS、權限、plpgsql 函式、internal schema 都要寫原生 SQL，會有兩套 migration 紀錄；Prisma Client 以擁有者身分連線會繞過 RLS。使用者決定不導入。

### API 版本規則

狀態：已確認（2026-12-05）。

- 路徑以 `/api/v1` 開頭。`v1` 內只做相容的變更：新增路由、回應新增欄位、請求新增選填欄位。
- 不相容的變更（刪除或改名欄位、改變型別或錯誤代碼的意義、請求新增必填欄位）要新開 `/api/v2` 的路由，`v1` 保留到前端全部改用新版。
- Supabase 網址裡的 `v1`（`/functions/v1`）是 Supabase 平台的版本，與我們的 API 版本無關。

### 登入憑證存在 HttpOnly Cookie，API 自動換新

狀態：已確認（2026-12-05 使用者選定，也符合 NFR-AUTH-04）。

- 登入成功時，API 用 Supabase Auth 取得 access token 與 refresh token，以兩個 Cookie 回傳：`dr_access`、`dr_refresh`，屬性 `HttpOnly; Secure; SameSite=Lax; Path=/api`。前端 JavaScript 讀不到。
- `dr_refresh` 的有效期間是 30 天，每次換新時重新計算（FR-AUTH-07，見 Open Questions「登入狀態保持 30 天的算法」）。
- 每個需要登入的請求：先用 `dr_access` 驗證；過期時用 `dr_refresh` 換新、回寫兩個 Cookie 後繼續處理，前端不必自己換。換新失敗回傳 `unauthorized` 並清除 Cookie。
- 也接受 `Authorization: Bearer <access token>`，給 `test:db` 與 Swagger UI 的「Authorize」使用。兩者都有時以 Bearer 為準。
- 跨站請求防護（CSRF）：`SameSite=Lax` 已擋下其他網站的 POST；另外要求 POST、PUT、PATCH、DELETE 帶 `X-Requested-With: daemon-run` 標頭，缺少時回傳 `csrf_rejected`（403）。用 Bearer 的請求不檢查。
- 開發時 `http://localhost` 被瀏覽器視為安全環境，可以設定 `Secure` Cookie。
- 前端的 `src/lib/apiClient.ts` 統一加上這個標頭、`credentials: 'same-origin'`，並把錯誤轉成 `ApiError`。

替代方案：登入回應帶 token、前端存 localStorage。實作較簡單，但網頁被植入惡意程式（XSS）時 token 會被偷走，也違反 NFR-AUTH-04。

### Auth 頻率限制依使用者 IP 計算

狀態：已確認（2026-12-06 使用者選定做法 B）。

問題：Supabase Auth 依發出請求的 IP 計算頻率限制（登入、換新憑證在 `/token`，5 分鐘 150 次、瞬間最多 30 次；註冊、忘記密碼、修改 Email 在 5 分鐘 30 次）。改成由 `api` 函式代發後，全部使用者共用 Edge Function 的 IP，實測連續登入約 35 次就回傳 429；有人刻意連打登入就能讓全站登不進來。

做法：
- 開啟專案的 **Enable IP address forwarding**（Management API 的 `security_sb_forwarded_for_enabled`）。
- `api` 函式呼叫 Supabase Auth 時改用新版 secret API key（`sb_secret_` 開頭，存成 Edge Function 的 secret `AUTH_SECRET_KEY`），並在 `Sb-Forwarded-For` 標頭帶上使用者 IP。舊的 `anon`、`service_role` key 不支援轉送。沒有設定 `AUTH_SECRET_KEY` 時沿用 anon key、不轉送（目前 dev 專案的狀態）。
- 使用者 IP 取 `cf-connecting-ip`，沒有時取 `X-Forwarded-For` 的第一個值（`session.ts` 的 `clientIpOf`）。
- 套用到所有會呼叫 Supabase Auth 的地方：註冊、登入、Cookie 換新、確認密碼、改密碼後重新登入、忘記與重設密碼、修改 Email。
- `test:db` 的每個請求與測試帳號登入各用一個隨機的文件用 IPv6（`2001:db8::/32`），有 `AUTH_SECRET_KEY` 時一次跑完全部測試也不會被擋。

實測（2026-12-06，在 `api` 暫時部署一條回傳請求標頭的路由，量測後已移除）：
- 直接呼叫 `<專案>.supabase.co/functions/v1/api/...` 時，Supabase 的閘道（Cloudflare）設定 `cf-connecting-ip`，並把請求自己帶的 `X-Forwarded-For` 覆寫成實際連線端的 IP；請求自己帶 `CF-Connecting-IP` 會被 Cloudflare 拒絕（error 1000）。所以直接呼叫時使用者 IP 無法偽造。
- 經由轉發層（Vite proxy、Vercel）時，連線端是轉發層本身，函式看到的是轉發層的 IP；轉發層帶的 `X-Forwarded-For` 也會被覆寫。開發時 Vite proxy 跑在組員自己的電腦，IP 就是組員的 IP，沒有影響。
- 正式環境若經 Vercel 轉發，所有使用者又會共用 Vercel 的 IP。部署平台確定時要另外讓轉發層用 Cloudflare 不會覆寫的自訂標頭傳使用者 IP，並加上只有轉發層知道的密鑰，API 只信任帶密鑰的請求（Vercel 的 rewrites 不能加請求標頭，需要 Middleware）。
- 尚未驗證：supabase-js 用 secret key 時會同時送出 `Authorization: Bearer sb_secret_...`（離線測試確認），Supabase 閘道是否接受要等建立 secret key 後實測（任務 12.4）。

替代方案：
- 只調高專案的額度：仍是全站一個額度，有人刻意連打一樣能讓全站登不進來。
- API 自己依 IP 限制：規則可自訂，但每次登入多寫一次資料庫，也一樣要解決 IP 可信度的問題。

- 實測（2026-12-06，dev 專案 Auth v2.199.0，開啟 IP 轉送後）：兩個轉送 IP 各連續登入 40 次，各自在第 31 次後回傳 429，互不影響；開關沒開時全部請求共用一個額度。先直接用完呼叫者 IP 的額度，再經由部署的 `api` 登入會回傳 `rate_limited`，確認 `api` 轉送的是呼叫者的 IP。
- 雲端的 `api` 不必另外設定 secret：沒有 `AUTH_SECRET_KEY` 時讀 Supabase 自動提供給 Edge Function 的 `SUPABASE_SECRET_KEYS`。開關要在每個專案的後台分別開啟（`config.toml` 不管理這項，`config diff` 看不出來）。

### config.toml 是雲端 Auth 設定的唯一來源

狀態：已確認（2026-12-06）。

- `supabase/config.toml` 對齊 dev 專案目前的值（寄信頻率 1 分鐘、OTP 8 碼、MFA TOTP 開啟、SMS 確認開啟、連線池 15／200、Storage vector 關閉），之後改 Auth 設定都改這個檔案、走 PR，再用 `npx supabase config push` 推到雲端。推送前先用 `npx supabase config diff` 確認只差預期的項目。
- dev 專案的 `site_url` 與 `additional_redirect_urls` 用 `http://localhost:5173`（`npm run dev` 的網址），重設信的連結開在跑著前端的那台電腦。正式專案上線時另外決定。
- 這次要推的差異（2026-12-06 `config diff` 確認）：dev 專案 `site_url`、`additional_redirect_urls`、`email.otp_expiry`（3600 → 1800，FR-AUTH-09）；驗證用專案另外把 Confirm email 關掉，與 dev 一致。`password_requirements` 兩邊都是空的，不影響行為。
- 重設信範本暫不推送：見 Decisions「重設信範本等接上自訂 SMTP 再套用」。
- 推送由使用者執行：自動權限檢查不允許代為推送雲端設定。

### 重設信範本等接上自訂 SMTP 再套用

狀態：已確認（2026-12-06）。

- 實測 `npx supabase config push` 回傳 400 `entitlement_required`（`auth.email_templates`）：免費方案使用 Supabase 內建寄信服務時不能修改信件範本，整批設定都沒有套用。
- 決定先把 `config.toml` 的 `[auth.email.template.recovery]` 註解掉，保留 `supabase/templates/recovery.html`；寄信的 issue 接上自訂 SMTP（Resend 或 Postmark）時再取消註解並推送。
- 影響：在那之前，Supabase 寄出的是預設範本，連結先到 supabase.co 驗證再轉回 `site_url`，網址不帶 `token_hash`，所以「點信中連結 → `POST /auth/password/reset`」的完整流程走不通。API 本身（`token_hash` 由 `generateLink` 產生）照常運作，`test:db` 的 AC-AUTH-11、12 不受影響。
- 範圍：本 change 只負責範本檔與 API；信件實際可用屬於寄信的 issue，與 Open Questions「寄信相關的驗收只測到 API 轉交」的決定一致。

### 修改密碼後換發目前裝置的登入憑證

狀態：2026-12-05 實作時決定（NFR-ACC-02）。

實測 Supabase Auth 以 admin 修改密碼時，會撤銷這個使用者全部的 session（包括正在操作的這個）。NFR-ACC-02 只要求「其他裝置」失效，所以 `PUT /me/password` 先登出其他 session、再改密碼，最後用新密碼登入一次並回寫 Cookie，讓目前裝置維持登入。用 Bearer 呼叫的用戶端（測試、Swagger UI）在改密碼後要重新取得 token。重新登入失敗（例如碰到 Auth 頻率限制，2026-12-06 實測）時密碼已經改好，API 仍回傳 204，但清掉 Cookie，目前裝置也要用新密碼重新登入；不回傳錯誤，以免使用者以為密碼沒改。

### 登入失敗鎖定在 API 計算

狀態：本 change 決定（NFR-AUTH-03）。

Supabase Auth 只有依 IP 的頻率限制，沒有依帳號的鎖定。新增 `internal.login_attempts(email_hash, failed_count, locked_until, updated_at)`：同一 Email 連續 5 次失敗後鎖定 15 分鐘，鎖定期間即使密碼正確也回傳 `account_locked`（429）；成功登入時歸零。Email 用小寫後的 SHA-256 存，不存明文。不存在的 Email 也計數，所以回應不透露帳號是否存在（NFR-AUTH-02）。

### 註冊與密碼相關流程

狀態：本 change 決定。

- 註冊（FR-AUTH-01、02、04）：`POST /auth/signup` 一次送 Email、密碼、暱稱、體重、時區；建立帳號、建立 `profiles` 並設定 Cookie（AC-AUTH-05 的「自動登入」）。Email 已存在回傳 `email_taken`（409，AC-AUTH-03 規格要求提示已註冊）。前端兩步驟的表單在送出前只做前端驗證。
- 忘記密碼（FR-AUTH-09、NFR-AUTH-02）：`POST /auth/password/forgot` 不論 Email 是否存在都回傳 204。Supabase 寄出的重設信，連結改成前端網址 `/reset-password?token_hash=...`（範本檔 `supabase/templates/recovery.html`，信中不出現 supabase.co；接上自訂 SMTP 才能套用，見 Decisions「重設信範本等接上自訂 SMTP 再套用」），有效時間設為 30 分鐘。
- 重設密碼：`POST /auth/password/reset` 帶 `tokenHash` 與新密碼；連結過期或用過回傳 `reset_link_invalid`（410，AC-AUTH-12）。
- 修改 Email（FR-ACC-01）、修改密碼（FR-ACC-02）、刪除帳號（FR-ACC-03）都先驗證目前密碼，錯誤回傳 `invalid_password`。修改 Email 交給 Supabase Auth 的確認流程（新 Email 確認後才生效）。

### OpenAPI 文件與 Swagger UI 由路由定義產生

狀態：已確認（2026-12-05 使用者同意新增 hono、@hono/zod-openapi、@hono/swagger-ui；同日實測後改用前端靜態頁，不用 @hono/swagger-ui）。

- 每條路由用 `@hono/zod-openapi` 的 `createRoute` 定義：路徑、方法、請求 schema、各狀態碼的回應 schema、說明與範例。驗證和文件出自同一份定義，不會不一致。
- `GET /api/v1/openapi.json` 回傳 OpenAPI 3.1 文件；Swagger UI 是前端網站的靜態頁 `/api-docs/index.html`（`public/api-docs/index.html`；Vite 開發伺服器不會把 `/api-docs/` 對應到 index.html，所以網址寫完整檔名。Vite proxy 的規則是 `/api/`，避免把 `/api-docs` 也轉走），從 jsDelivr 載入固定版本的 swagger-ui-dist 並加上 integrity 檢查，讀取 `/api/v1/openapi.json`，試打時自動帶 `X-Requested-With`。兩者不需登入，正式環境也開放（API 的路徑與格式不是秘密，資料仍受登入與 RLS 保護）。
- 請求與回應 schema 放在 `src/types/api/`，依模組分檔（`activities.ts`、`auth.ts`…），前端的 `api.http.ts` 用同一份 schema 驗證回應、推導型別。
- 實測（2026-12-05，任務 9.1）：
  - 版本固定為 hono 4.13.19、@hono/zod-openapi 1.6.3（peer：zod ^4、hono >=4.10），都選發布滿兩週的版本；swagger-ui-dist 5.35.0（只從 CDN 載入，不裝套件）。
  - `src/types/api/errors.ts` 用一般的 `zod` 定義，以 `openAPIRegistry.register` 登記後能產生 OpenAPI 3.1 的 components，不必改用 `@hono/zod-openapi` 匯出的 `z`。
  - 部署到 dev 專案後，不帶金鑰呼叫 `/functions/v1/api/v1/openapi.json` 回傳 200（`verify_jwt = false` 生效），函式收到的路徑是 `/api/v1/...`。
  - 同一函式回傳的 Swagger UI HTML 被改成 `text/plain`，瀏覽器不會顯示頁面。Supabase 文件寫明 Edge Function 的 GET 回應若是 `text/html` 會被改成 `text/plain`；轉發也不會改變這個標頭。所以改成前端靜態頁 `/api-docs`，不用 @hono/swagger-ui。

### 頭像存在 Supabase Storage

狀態：本 change 決定（FR-PROF-02）。

新增私有 bucket `avatars`，路徑 `<user_id>/avatar`。`PUT /api/v1/me/avatar` 收 multipart 的 JPG 或 PNG，最大 5 MB，不符時回傳 `invalid_file_type` 或 `file_too_large`；裁成正方形由前端在上傳前完成。`profiles.avatar_url` 存 Storage 路徑。`GET /api/v1/me/avatar` 由 API 讀出圖片回傳（`Cache-Control: private, max-age=3600`），沒有頭像時回傳 `not_found`，所以前端的圖片網址也是 `/api/v1/...`。MVP 只有本人會看到自己的頭像，每次載入多一次函式呼叫可以接受。

替代方案：回傳 Storage 的簽名網址，省去函式呼叫，但前端會看到 supabase.co 的網址，與「前端不接觸 Supabase 網址」不符。

## Implementation Contract

**資料表（public）**

| 表 | 主鍵 | 對應規格實體 | 備註 |
| --- | --- | --- | --- |
| profiles | id → auth.users.id | User（Auth 以外的欄位） | weight_kg 必填；weekly_goal_count 預設 3 |
| activities | id | Activity（不含 effort） | 另有 version 欄位；current_snapshot_id 可為 null |
| activity_tracks | activity_id | TrackPoint | points 為欄式 jsonb |
| effort_snapshots | id | EffortSnapshot（不含努力值） | params_version 參照 internal.param_sets.version |
| segments | (snapshot_id, idx) | Segment（不含 coef、effort） | |
| activity_edits | id | ActivityEdit | changes 為 jsonb |
| daily_summaries | (user_id, local_date) | DailySummary（不含努力值） | distance_m_by_type 為 jsonb |
| notifications | id | Notification | channels 為 text[] |
| notification_prefs | user_id | NotificationPref | type_prefs、workout_reminders 為 jsonb；quiet_start／quiet_end 為 time |
| badges | id | Badge | rule 為 jsonb |
| user_badges | (user_id, badge_id) | UserBadge | |
| badge_grant_logs | id | BadgeGrantLog | activity_id 可為 null |

`internal` schema 的表見「努力值欄位放在前端讀不到的 internal schema」。所有外鍵在使用者刪除時連帶刪除。欄位名稱、型別與可否為 null 以各模組資料模型表為準。

**API 路由（全部在 `/api/v1` 之下；「登入」欄為否的路由不需要登入）**

已完成的 5 支端點（任務 6.2–6.8）的請求與回應格式不變，只換路徑；2026-12-05 以前的函式名稱寫在括號內。

| 方法與路徑 | 登入 | 請求 | 成功回應 | 對應需求 |
| --- | --- | --- | --- | --- |
| POST /auth/signup | 否 | email、password、nickname、weightKg、timezone | 201 目前使用者，設定 Cookie | FR-AUTH-01、02、04 |
| POST /auth/login | 否 | email、password | 200 目前使用者，設定 Cookie | FR-AUTH-06、07、NFR-AUTH-02、03 |
| POST /auth/logout | 是 | 無 | 204，清除 Cookie 並撤銷 refresh token | FR-AUTH-08 |
| GET /auth/session | 否 | 無 | 200 目前使用者，未登入時回傳 `unauthorized` | AC-AUTH-07 |
| POST /auth/password/forgot | 否 | email | 204（不論 Email 是否存在） | FR-AUTH-09、NFR-AUTH-02 |
| POST /auth/password/reset | 否 | tokenHash、password | 204 | FR-AUTH-09、AC-AUTH-12 |
| PUT /me/email | 是 | password、newEmail | 202（新 Email 確認後才生效） | FR-ACC-01 |
| PUT /me/password | 是 | currentPassword、newPassword | 204 | FR-ACC-02 |
| GET /me/profile | 是 | 無 | 個人資料（camelCase，不含努力值） | FR-PROF-01、04..07 |
| PATCH /me/profile | 是 | 可改欄位的部分集合 | 更新後的個人資料 | FR-PROF-01、03..07 |
| PUT /me/avatar | 是 | multipart：file（JPG／PNG，≤ 5 MB） | 204 | FR-PROF-02 |
| GET /me/avatar | 是 | 無 | 圖片 | FR-PROF-02 |
| POST /me/deletion（原 account-delete） | 是 | password | deletionRequestedAt、deletionScheduledAt | FR-ACC-03 |
| DELETE /me/deletion（原 cancel_account_deletion） | 是 | 無 | `{ cancelled }` | FR-ACC-04 |
| GET /me/notification-prefs | 是 | 無 | 通知設定 | FR-NOTI-04、05 |
| PUT /me/notification-prefs | 是 | 通知設定（帳號安全不可關） | 更新後的通知設定 | FR-NOTI-04、05 |
| GET /activities | 是 | query：type?、includeHidden?、cursor?、limit（預設 20） | items、nextCursor | FR-HIST-01..04 |
| GET /activities/deleted | 是 | 無 | 30 天內刪除的紀錄與剩餘天數 | FR-EDIT-08、AC-EDIT-06、07 |
| GET /activities/{id} | 是 | 無 | 紀錄、目前快照（熱量明細）、區段、編修紀錄 | FR-DTL-01..04 |
| POST /activities/manual（原 activities-create-manual） | 是 | type、startedAt、elapsedSec、distanceM?、ascentM?、note? | activityId、version、kcal、brokenRecords、badges | FR-REC-01、04、06、FR-TRD-05 |
| POST /activities/import-gpx（原 activities-import-gpx） | 是 | multipart：file、type、confirmDuplicate? | 同上 | FR-REC-02、03、04、FR-TRD-05 |
| PATCH /activities/{id}（原 activities-update） | 是 | version、changes | activityId、version、kcal、badges | FR-EDIT-01..06 |
| POST /activities/{id}/hide、/unhide、/delete、/restore（原 activities-set-state） | 是 | version | 同上 | FR-EDIT-07、08、FR-EFF-04 |
| GET /trends/summary | 是 | query：period、anchorDate | 本期與上期總量 | FR-TRD-01、02 |
| GET /trends/weekly-kcal | 是 | query：from、to | 每週各類型熱量 | FR-TRD-03 |
| GET /trends/personal-records | 是 | 無 | 個人紀錄與連續週數 | FR-TRD-04、06 |
| GET /notifications | 是 | query：cursor?、limit（預設 20） | items、nextCursor、unreadCount | FR-NOTI-01 |
| POST /notifications/{id}/read | 是 | 無 | 204 | FR-NOTI-02 |
| POST /notifications/read-all | 是 | 無 | 204 | FR-NOTI-03 |
| GET /badges | 是 | query：q?（名稱搜尋） | active 徽章、已取得時間、progress（#38 前為 null） | FR-BADGE-01..03 |
| GET /openapi.json | 否 | 無 | OpenAPI 3.1 文件 | — |

Postgres function 的權限不變：`get_trend_summary`、`get_weekly_kcal`、`get_personal_records`、`cancel_account_deletion` 仍授權給 authenticated，改由 `api` 函式以使用者 token 呼叫，函式內仍只查 `auth.uid()`；`get_compute_context`、`save_activity_results` 仍只限 service_role。

「最近刪除」清單：`deleted_at` 在 30 天內的列；滿 30 天的列不回傳也不可還原，即使尚未被排程清除。

**行為與失敗模式**

- 查他人資料回傳 0 列；端點對他人紀錄回傳 `not_found`（API 層的 404）。
- 讀努力值得到權限錯誤或「欄位不存在」，這是預期結果。
- 寫入失敗時整個交易回滾，不留半套資料。
- GPX 解析拒絕含 DOCTYPE 或外部實體參照的檔案（NFR-REC-03）。
- hide、unhide、delete、restore 都會重算當日後續紀錄並更新 DailySummary。

**驗收方式**

- 資料權限測試（Vitest + supabase-js，前端金鑰）：AC-DTL-04、AC-EFF-05。
- 端點與資料庫函式測試（Vitest）：以 AC 編號命名，涵蓋 spec `api-endpoints` 的每個情境。
- 計算模組介面與 `recomputeDay` 的單元測試用 Vitest。
- 在驗證用專案重設資料庫後，從頭套用 migration 與 seed。
- `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test` 通過。

**範圍**

- 範圍內：migration、RLS、internal schema、ParamSet seed、上表全部路由、計算模組介面與暫時實作、`recomputeDay`、`src/types/enums.ts`、`src/types/api/`、`src/lib/apiClient.ts`、Vite proxy、OpenAPI 與 Swagger UI、`avatars` bucket、`internal.login_attempts`、Auth 重設信範本檔（套用到雲端屬於寄信的 issue）與連結有效時間、`.env.example`、連線說明、react-patterns.md「API 與資料取得」的更新。
- 2026-12-05 移除：`src/lib/supabase.ts`（前端不再使用 supabase-js）、5 支單獨的 Edge Function 資料夾。
- 範圍外：見 Non-Goals。

## Risks / Trade-offs

- [PR #17、#18 尚未合併] → 先做 migration、資料庫函式；需要 npm、Vitest、supabase-js、Zod 的工作等兩個 PR 合併、本分支 rebase 後再做。
- [範圍大，PR 需要 4 位組員審查] → 依任務分組，每組完成就推上 Draft PR 讓組員分段看。
- [約 10 萬點以上的 GPX 寫入超過預設 8 秒查詢時限（已實測，見「GPX 匯入不用 XML 套件，實測上傳大小與時間」）] → service_role 的查詢時限放寬為 60 秒；超大檔要等 30 秒以上，前端提示另在 GPX 匯入前端的 issue 處理。
- [暫時計算實作回傳固定值，端點測試無法驗證熱量數字] → 熱量數字的 AC（AC-REC-01、AC-KCAL-*、AC-EFF-01..04 的數值部分）留給 #29 測試；本 change 的測試只驗證流程、狀態與彙總一致。
- [一次建 13 個實體，之後可能要改欄位] → 欄位變動一律另開 migration。
- [規格寫 epoch 毫秒、資料庫用 timestamptz] → API 層統一轉換，另開 PR 補註規格。
- [共用 dev 專案，測試或 migration 可能影響其他組員] → 測試帳號隨機且測完刪除；migration 只在合併後 push；重設只在驗證用專案做。
- [service role key 分給每位組員，能略過所有 RLS] → 只放本機 `.env.local`，用密碼管理工具分享，不進 issue、PR 或聊天。
- [Supabase 預設會把 public 新表的權限授權給 anon、authenticated（依記憶，未查證）] → internal 表建在 `internal` schema，migration 明確撤銷 anon、authenticated 對該 schema 的 usage；由 AC-EFF-05 測試確認。
- [免費方案最多 2 個專案，閒置一週會暫停] → dev 與驗證用專案剛好用完額度；驗證前先到後台恢復驗證用專案。
- [沒有 Docker，Edge Function 無法在本機執行（1.3 已實測）] → 端點部署到 dev 專案再測，每次修改都要重新部署，開發循環較慢；邏輯盡量放在可本機測試的純 TypeScript 模組。
- [範圍在 2026-12-05 擴大：新增約 25 條路由（估計，以 Implementation Contract 的路由表計算）、登入流程與 Swagger] → PR #55 延後合併，前端 issue 要等更久才能串接。依任務分組推上 PR，讓組員分段審查。
- [所有登入請求都從 Edge Function 發到 Supabase Auth，Supabase 依 IP 的頻率限制會把所有使用者算成同一個來源] → **2026-12-05 實測成立**：經由部署在 dev 專案的 `api` 連續登入 40 次，第 36 次起開始回傳 429（`over_request_rate_limit`），API 轉成 `rate_limited`。上線後全站共用這個額度，需要團隊決定：調高專案的 Auth 頻率限制、轉送使用者 IP，或在 API 自己做頻率限制（見 Open Questions）。`npm run test:db` 一次跑完全部檔案（約 60 次登入）也會碰到，個別檔案單獨執行都通過。 **決定（2026-12-06）**：採官方的 IP 轉送，見「Auth 頻率限制依使用者 IP 計算」。
- [同一個 refresh token 被兩個同時送出的請求換新，可能被 Supabase 視為重複使用而撤銷登入] → 2026-12-05 實測（`apiGateway.test.ts` 的 `two concurrent requests can renew the same refresh cookie`）：兩個請求都回傳 200，兩組新 Cookie 之後都能使用，不會被登出。
- [每次讀取多一次 Edge Function 呼叫與轉發，延遲增加] → 2026-12-05 量測（從台灣）：Node 直接呼叫 Hono app 查 20 筆紀錄列表約 220 ms；經 Vite proxy 呼叫部署在 dev 專案的 `api`，列表 527 ms、新增手動紀錄 636 ms、註冊 4.1 秒（含冷啟動）。登入 39 次的 p50 314 ms、p95 412 ms，符合 NFR-AUTH-05（p95 < 1 秒）。
- [單一函式出錯會讓全部 API 失效] → 部署前跑完 `test:db`；部署後 README 列出的冒煙測試要涵蓋 `/auth/session` 與一條寫入路由。
- [Vercel 是假設，部署平台尚未確認] → 只寫 README 範例，不建立設定檔；改用其他平台時只需換轉發設定，API 路徑不變。

## Migration Plan

- 這是第一批 migration，沒有既有資料。
- 開發中：migration 推到驗證用專案，重設並從頭套用確認可以跑完。
- 部署：PR 合併進 `dev` 後，由一位組員對 dev 專案執行 `npx supabase db push --remote=xxvzvihyaqmjwamtwdwa`、套用 seed，並部署 Edge Function。
- 回滾：dev 專案目前沒有正式資料，必要時約好時間重設後重新套用。

## Open Questions

- **規格差異（另開 docs PR，不在本 change 修改 docs/specs；已回報於 #54）**：
  - shared/data-conventions.md 寫「epoch 毫秒（UTC）」，資料庫改用 `timestamptz`。
  - 01-member/README.md 的 User.passwordHash 與 UserSession 由 Supabase Auth 管理。
  - Activity 新增併發控制用的 `version` 欄位（NFR-EDIT-02）。
  - FR-EFF-04 只寫編修、隱藏、刪除時重算；本 change 也在取消隱藏與還原時重算。
  - 04-record-edit/record-edit.md「可編輯的欄位」表寫隱藏「不會重算熱量與努力值」，與 FR-EFF-04 的「隱藏時重算當日後續紀錄」看起來矛盾；本 change 解讀為被隱藏的那筆本身不重算，後續紀錄要重算。
  - docs/conventions 沒有規定跨功能共用的 Zod schema 放哪裡；本 change 用 `src/types/enums.ts`。
  - docs/spectra/config.yaml 仍寫後端未定（PR #17 已合併，待更新）。
  - AC-PROF-06 要求改每週目標後「上週仍算達成」，計算連續運動週數需要每週當時的目標次數，但 User 只存目前的 weeklyGoalCount。6.7 先用目前的目標判斷每一週，要符合 AC-PROF-06 需另加目標變更紀錄。
  - 02-activity/README.md 的 distanceM、ascentM 型別為 number，但手動輸入可不填（FR-REC-01）；資料庫存 null。
  - 01-member/README.md 的 defaultActivityType 沒有預設值，註冊流程不填；資料庫預設 walk。
  - react-patterns.md「測試不連真正的 Supabase」只涵蓋前端測試；資料庫整合測試另用 `npm run test:db`，需在慣例補註。
  - FR-TRD-04 的「最快 5 公里（跑步）」沒有定義算法；本 change 以距離至少 5 公里的跑步的平均配速換算（移動時間 × 5000 ÷ 距離），不找軌跡中最快的 5 公里區段。
  - FR-TRD-05 沒有定義第一筆紀錄是否算破紀錄；本 change 只在原本已有紀錄且新紀錄嚴格較好時回報。
  - 隱藏中的紀錄修改類型或時間時，本 change 不產生新快照，等取消隱藏時再重算；規格沒有寫這個情況。
  - 隱藏與刪除也寫進 ActivityEdit（欄位 hidden、deletedAt），FR-EDIT-05 只寫「每次修改」。
  - FR-ACC-03 的通知信、NFR-ACC-03 期滿後永久刪除，以及刪除滿 30 天紀錄的永久清除，都需要排程，不在本 change；本 change 只讓滿 30 天的紀錄從最近刪除消失且不可還原。
  - 新增錯誤代碼 invalid_request（400）給格式錯誤的請求；規格沒有列出。
  - 重算時用目前的 ParamSet，不沿用紀錄原本快照的版本；規格沒有寫重算該用哪一版參數。
- **2026-12-05 實作 /api/v1 時發現、需要團隊決定的事（尚未回報）**： 頻率限制與 dev 專案的 `site_url` 於 2026-12-06 決定。
  - **Supabase Auth 的頻率限制全站共用**：所有登入、註冊都由 `api` 函式發出，Supabase 依 IP 計算，實測連續約 35 次登入後回傳 429。上線前要決定：調高專案的頻率限制（後台 **Authentication → Rate Limits**）、改由 API 自己依使用者 IP 限制，或其他做法。dev 專案也建議調高，否則 `npm run test:db` 一次跑完會失敗。 **決定（2026-12-06）**：採做法 B（轉送使用者 IP），見 Decisions「Auth 頻率限制依使用者 IP 計算」。
  - **Auth 設定還沒套用到 dev 專案**：重設信範本與 30 分鐘有效時間寫在 `supabase/config.toml`，但 `supabase config push` 會一併覆蓋 `site_url` 等設定，沒有執行。要先決定 dev 專案的 `site_url`，再推送或在後台手動修改（任務 12.2 因此未完成）。 **決定（2026-12-06）**：`config.toml` 對齊雲端後當作唯一來源，dev 的 `site_url` 用 `http://localhost:5173`，見 Decisions「config.toml 是雲端 Auth 設定的唯一來源」。 **更新（2026-12-06）**：推送時發現免費方案不能改範本，範本先拿掉，見 Decisions「重設信範本等接上自訂 SMTP 再套用」。
  - **頭像不會隨帳號刪除**：Storage 的檔案沒有外鍵，刪除帳號時不會連帶刪除。期滿永久刪除帳號的排程（FR-ACC-05）要一併刪除 `avatars/<user_id>/`。 **決定（2026-12-05）**：頭像要跟著帳號刪除，由負責期滿永久刪除的 issue 處理。目前前端還不提供更換頭像的畫面，但 `PUT /me/avatar`、`GET /me/avatar` 與 `avatars` bucket 保留（FR-PROF-02 仍是 MVP）。
  - **NFR-ACC-04 的時間紀錄**：Email、密碼變更與刪除申請、取消要「留下時間紀錄」。目前只有 Supabase Auth 自己的稽核紀錄（後台 **Authentication → Logs**），`profiles` 只記刪除申請時間。是否需要自己的紀錄表要決定。 **決定（2026-12-05）**：先不另外建表。
  - **寄信相關的驗收只測到 API 轉交**：AC-AUTH-11（只有已註冊者收到信）、AC-ACC-02（新舊信箱的通知）的寄信由 Supabase Auth 負責；`test:db` 把寄信換成記錄呼叫，沒有驗證實際收信。要用真實信箱手動確認一次（Supabase 內建寄信服務每小時只能寄少量信件、只寄給專案成員）。 **決定（2026-12-05）**：之後實作寄信的 issue 再完整做完這些驗收。
- **2026-12-05 改為自訂 API 後發現的規格差異（尚未回報，完成後補在 #54）**：
  - **Email 驗證信（FR-AUTH-03、AC-AUTH-05、06）**：規格要求「註冊後自動登入、寄驗證信、未驗證也能照常使用」。Supabase Auth 開啟 Email 驗證時，未驗證的帳號不能登入；關閉時不會寄驗證信。要符合規格，需要自己產生驗證連結並另用寄信服務寄出（寄信服務尚未選定，與 #40 相關）。本 change 不做，需要團隊決定做法與負責的 issue。 **進度（2026-12-05）**：寄信服務打算採用 Resend 或 Postmark（尚未選定），驗證信在接上寄信服務時一起做。
  - **登入狀態保持 30 天的算法（FR-AUTH-07、AC-AUTH-07）**：規格沒寫是「登入後 30 天」還是「最後一次使用後 30 天」。本 change 採最後一次使用後 30 天（每次換新憑證時延長 Cookie）。
  - **重設密碼後的帳號安全通知信（FR-AUTH-10、AC-AUTH-13）**：需要寄信，屬於 #37、#40，本 change 不寄。
  - **註冊的請求形式**：規格是兩步驟表單，本 change 在第二步送出時一次建立帳號與個人資料；第一步只做前端驗證，所以 AC-AUTH-03「Email 已註冊」要到第二步送出才會知道。若要在第一步就提示，需另加查詢 Email 是否存在的路由，但這會透露帳號是否存在，與 NFR-AUTH-02 的精神衝突。 **決定（2026-12-05）**：維持在第二步送出時才回應 `email_taken`。
  - **徽章進度（FR-BADGE-03）**：進度的算法屬於 #38，本 change 的列表回傳 `progress: null`。
  - **docs/conventions/react-patterns.md** 的「API 與資料取得」與規則要改成 `api.http.ts` 為目前的實作（本 change 會修改，屬於慣例，不是 docs/specs）。
