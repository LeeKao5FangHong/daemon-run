## Context

- 後端採 Supabase（Auth、資料庫、儲存），前端透過各功能的 `api.ts` 介面存取，Supabase 實作放在 `api.supabase.ts`。這是 #16 的決定，文件在 PR #17，尚未合併進 `dev`。
- `dev` 目前沒有 Vite 專案（PR #18 尚未合併），也還沒有 `supabase/` 資料夾。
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
- 計算模組介面定好，#29、#38 只要填入實作，不必改端點。
- 組員照說明能連到 dev 資料庫，金鑰不進版控。

**Non-Goals:**

- 熱量與努力值的計算公式（kcalCalculator、區段切分、強度係數、軟上限）：屬於 #29。本 change 只放回傳固定值的暫時實作。
- 徽章的判斷與發放規則：屬於 #38。本 change 只在端點預留呼叫點，暫時實作不發放任何徽章。
- 各功能前端的 `api.ts`、`api.supabase.ts`、Hook 與畫面：屬於各前端 issue。
- 通知相關端點、Email 寄送（含帳號安全通知信、每週摘要）：屬於 #37、#40。
- 軟刪除 30 天後永久刪除、帳號待刪除期滿後永久刪除（AC-ACC-06）、通知 90 天後清除的排程：屬於 #36、#37、#39。
- 列表、詳情、通知、徽章列表等單表讀取：前端依 RLS 直接查表，不另寫端點。
- 註冊、登入、改 Email、改密碼：直接使用 Supabase Auth。
- 期間限定徽章、徽章管理後台、裝置管理、Google／Apple 登入：規格標為「後續」或「待決定」。
- 隱藏、刪除、還原加上時間限制：使用者討論過，不做。
- 凍結已結算的努力值：要做，但不在本 change。需求先加進 docs/specs，再另開 issue；屆時在 `recomputeDay` 加凍結判斷，並另開 migration 加欄位（例如 `internal.daily_effort_summaries.frozen_at`）。
- 開放努力值給前端：FR-EFF-05 不允許；日後要開放時先改 docs/specs，再加讀取函式。
- 修改 docs/specs：規格差異另開 PR。

## Decisions

### 時間欄位用 timestamptz

狀態：已確認。

所有時間點欄位在資料庫用 `timestamptz`，以 UTC 儲存，欄位名稱以 `_at` 結尾；`api.supabase.ts` 讀寫時與 epoch 毫秒互轉，前端型別仍是 `number`。`localDate` 用 `date`，`quietStart`／`quietEnd` 用 `time`。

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
| invalid_password | 401 | 刪除帳號時密碼錯誤 |
| unauthorized | 401 | 沒有登入 |
| invalid_request | 400 | 請求格式錯誤或缺少必填欄位（前端表單已先驗證，正常操作不會出現） |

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

資料庫欄位用 snake_case 並保留單位（`distance_m`、`moving_sec`、`avg_speed_mps`），表名用複數 snake_case。`api.supabase.ts` 在 select 中直接改名（例如 `.select('id, distanceM:distance_m')`）取得 camelCase；Edge Function 與 Postgres function 的回應以 camelCase 鍵名組 JSON。不另裝轉換套件。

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

**端點**

| 端點 | 種類 | 輸入 | 成功回應 | 對應需求 |
| --- | --- | --- | --- | --- |
| activities-create-manual | Edge Function | type、startedAt、durationSec、distanceM?、ascentM?、note? | 紀錄摘要、kcal、brokenRecords、grantedBadges | FR-REC-01、04、06、FR-TRD-05 |
| activities-import-gpx | Edge Function | multipart：file、type、confirmDuplicate? | 同上 | FR-REC-02、03、04、FR-TRD-05 |
| activities-update | Edge Function | activityId、version、變更欄位 | 更新後的紀錄、version | FR-EDIT-01..06 |
| activities-set-state | Edge Function | activityId、version、action（hide／unhide／delete／restore） | 更新後的紀錄、version | FR-EDIT-07、08、FR-EFF-04 |
| account-delete | Edge Function | password | deletionScheduledAt | FR-ACC-03 |
| cancel_account_deletion | Postgres function（authenticated） | 無 | 無 | FR-ACC-04 |
| get_trend_summary、get_weekly_kcal、get_personal_records | Postgres function（authenticated） | 見 Decisions | 見 Decisions | FR-TRD-01..06 |
| get_compute_context | Postgres function（只限 service_role） | user_id、local_date | ParamSet 與當日各紀錄的努力值 | FR-EFF-04、FR-EFF-05 |
| save_activity_results | Postgres function（只限 service_role） | 計算結果 | 無 | 交易寫入 |

「最近刪除」清單由前端直接查 `activities`：`deleted_at` 在 30 天內的列；滿 30 天的列不回傳也不可還原，即使尚未被排程清除。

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

- 範圍內：migration、RLS、internal schema、ParamSet seed、上表全部端點、計算模組介面與暫時實作、`recomputeDay`、`src/types/enums.ts`、`.env.example`、`src/lib/supabase.ts`、連線說明。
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
