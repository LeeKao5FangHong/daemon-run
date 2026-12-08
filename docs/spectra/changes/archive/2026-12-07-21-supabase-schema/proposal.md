## 涵蓋的規格

| docs/specs 檔案 | 編號 |
| --- | --- |
| shared/data-conventions.md | 實體關聯、ParamSet |
| shared/nfr-common.md | NFR-COM-02、NFR-COM-03、NFR-COM-10、NFR-COM-12 |
| 01-member/README.md | User、UserSession 資料模型 |
| 01-member/auth.md | FR-AUTH-01、02、04、06..09、NFR-AUTH-02..05、AC-AUTH-03、07..12（後端部分） |
| 01-member/profile.md | FR-PROF-01..07（後端部分） |
| 01-member/account.md | FR-ACC-01..04、AC-ACC-04、AC-ACC-05 |
| 02-activity/README.md | Activity、TrackPoint、Segment、EffortSnapshot 資料模型與參數 |
| 02-activity/recording.md | FR-REC-01..04、FR-REC-06、NFR-REC-01、NFR-REC-03、AC-REC-02、AC-REC-03、AC-REC-04、AC-REC-06 |
| 02-activity/calories.md | FR-KCAL-05、FR-KCAL-06、MET 表 |
| 02-activity/effort.md | FR-EFF-04、FR-EFF-05、AC-EFF-04（流程部分）、AC-EFF-05、強度係數表 |
| 03-record-view/README.md | DailySummary 資料模型 |
| 03-record-view/history.md | FR-HIST-01..04、FR-DTL-01..04（資料部分）、AC-DTL-04 |
| 03-record-view/trends.md | FR-TRD-01..06、AC-TRD-01..07 |
| 04-record-edit/record-edit.md | FR-EDIT-01..08、NFR-EDIT-02、ActivityEdit 資料模型、AC-EDIT-01..08 |
| 05-notification/notification.md | Notification、NotificationPref 資料模型、FR-NOTI-01..05（資料部分） |
| 06-badge/badge.md | Badge、UserBadge、BadgeGrantLog 資料模型、FR-BADGE-01..03（資料部分）、FR-BADGE-04（只預留呼叫點） |

對應 GitHub issue #21。前置：#3（PR #18，Vite 專案）、#16（PR #17，技術選型：後端採 Supabase），兩者都已合併。

## Why

各模組的 feat issue（#28–#40）都要讀寫同一批資料表，而且紀錄、編修、趨勢的前端 issue 大多只標前端，後端端點沒有歸屬。如果各自建表、各自寫端點，migration 會衝突，權限與錯誤格式也會不一致。努力值只能在後台使用（FR-EFF-05），必須從權限層擋住。所以這次一次建好全部 MVP 資料表、權限、參數版本與後端 API，之後的前端與計算工作才能平行開發。

2026-12-05 使用者決定：前端呼叫的 API 一律由我們定義路徑與格式，加上版本號（`/api/v1/...`），不讓前端直接接觸 Supabase 的網址與查詢語法；並用 Swagger UI 提供完整的 API 文件，讓前端組員查詢怎麼呼叫。這樣以後換後端時前端不必改，也符合 NFR-AUTH-04（登入憑證存在 HttpOnly Cookie，前端 JavaScript 讀不到）。

## What Changes

- 新增 Supabase migration，依各模組資料模型建立 MVP 全部資料表：會員個人資料（搭配 Supabase Auth）、Activity、TrackPoint（欄式 JSON）、Segment、EffortSnapshot、ParamSet、DailySummary、ActivityEdit、Notification、NotificationPref、Badge、UserBadge、BadgeGrantLog。
- 時間欄位一律用 `timestamptz`，由 API 轉成 epoch 毫秒。
- 每張使用者資料表都開 RLS，登入者只能讀寫自己的資料（NFR-COM-02、NFR-COM-03）；努力值與 ParamSet 放在不對外開放的 `internal` schema，前端讀不到（FR-EFF-05）。
- 軌跡存成 `activity_tracks` 表的欄式 jsonb；資料庫欄位用 snake_case，API 回應用 camelCase；列舉值用 text 加 check，以 Zod 在 `src/types/enums.ts` 定義。
- 新增 ParamSet 初版 seed（FR-KCAL-06）。
- 計算採「Edge Function 用純 TypeScript 模組計算，再呼叫一支 Postgres function 在單一交易內寫入」。本 change 只定計算模組的介面並放回傳固定值的暫時實作；真正的熱量與努力值公式由 #29 完成，徽章判斷由 #38 完成，端點預留呼叫點。
- 後端 API（全部在 `/api/v1/` 之下，由單一 Edge Function `api` 提供）：
  - 紀錄寫入：新增手動紀錄、匯入 GPX、編修並重算、隱藏／取消隱藏、刪除／還原（FR-REC-01..04、FR-EDIT-01..08、FR-EFF-04）。隱藏、取消隱藏、刪除、還原都重算當日後續紀錄。
  - 讀取：紀錄列表（分頁、類型篩選、顯示已隱藏）、詳情（含熱量明細、區段、編修紀錄）、最近刪除、趨勢、每週熱量、個人紀錄、通知與未讀數、通知設定、徽章列表、個人資料。
  - 帳號與登入：註冊、登入（連續失敗鎖定）、登出、取得目前登入狀態、忘記密碼、重設密碼、修改 Email、修改密碼、刪除帳號與取消刪除、上傳頭像。
  - 登入憑證以 HttpOnly、Secure、SameSite=Lax Cookie 保存，API 在憑證過期時自動換新；會改變資料的請求要帶自訂標頭，擋下跨站請求。
  - OpenAPI 文件與 Swagger UI：文件在 `/api/v1/openapi.json`，由路由的 Zod 定義產生；Swagger UI 頁面放在前端網站的 `/api-docs`（Supabase 會把函式回應的 HTML 改成純文字），與實際驗證規則一致。
  - 版本規則：`/api/v1` 內只做相容的變更（新增欄位、新增路由）；不相容時新開 `/api/v2`。
- **BREAKING**（只影響本分支，尚未有前端使用）：原本 5 支各自部署的 Edge Function（`activities-create-manual` 等）合併進 `api`，並從 dev 專案移除；趨勢與取消刪除的 Postgres function 改為只由 API 呼叫。
- 前後端共用的請求與回應 Zod schema 放在 `src/types/api/`；前端以 `src/lib/apiClient.ts` 呼叫 API，不再直接使用 supabase-js。原本的 `src/lib/supabase.ts` 移除。
- 開發時 Vite proxy 把 `/api` 轉到 dev 專案的 `api` 函式；正式環境先假設部署在 Vercel，以 rewrites 轉發（部署平台仍待團隊確認，只寫在 README，不建立 `vercel.json`）。
- 開發與測試連共用的雲端 dev 專案，另開一個驗證用專案確認 migration 能從頭跑完；測試全部用 Vitest。
- 不導入 Prisma：migration 維持 Supabase CLI（RLS、權限、plpgsql 函式與 internal schema 都是 Prisma 管不到的部分）。

## Non-Goals (optional)

見 design.md 的 Goals / Non-Goals。

## Capabilities

### New Capabilities

- `data-schema`: 資料表的存取邊界：使用者只能存取自己的資料，前端讀不到任何努力值欄位。
- `api-endpoints`: 紀錄寫入、紀錄與通知等讀取、趨勢、帳號刪除的端點行為：輸入驗證、錯誤代碼、重算與彙總更新、併發修改保護。
- `api-gateway`: API 的共通規則：`/api/v1` 路由與版本、Cookie 登入憑證與跨站請求防護、錯誤格式、OpenAPI 文件與 Swagger UI。
- `auth-api`: 註冊、登入、登出、忘記與重設密碼、修改 Email 與密碼的端點行為，包含登入失敗鎖定與不透露帳號是否存在。

### Modified Capabilities

（無）

## Impact

- 跨模組影響：
  - 會員：註冊、登入、忘記密碼（#28）、個人資料、修改 Email 與密碼、刪除帳號（#39）的前端改呼叫本 change 的 API。
  - 運動紀錄：新增與匯入（#31、#32）呼叫本 change 的 API；計算公式在 #29 填入計算模組介面。
  - 紀錄查閱：列表、詳情（#33、#34）、趨勢與個人紀錄（#35）呼叫本 change 的 API，不再直接查表。
  - 紀錄編修：編修、隱藏、刪除、還原（#36）呼叫本 change 的 API。
  - 通知：讀取與設定的 API 由本 change 提供；產生通知與 Email 不在範圍（#37、#40）。
  - 徽章：列表 API 由本 change 提供，進度欄位等 #38 填入；判斷呼叫點已預留。
- 新增檔案：supabase/config.toml、supabase/migrations/ 下的 migration、supabase/seed.sql、supabase/functions/api/ 與共用模組、src/types/enums.ts、src/types/api/、src/lib/apiClient.ts、.env.example，以及 Vitest 資料權限與 API 測試。
- 移除：supabase/functions/ 下原本 5 支單獨的函式資料夾、src/lib/supabase.ts。
- 新增依賴：@supabase/supabase-js（Edge Function 與測試使用，前端不再 import）、zod、supabase（CLI，devDependency）、hono、@hono/zod-openapi（使用者原本同意三個套件；@hono/swagger-ui 因 Supabase 不能回傳 HTML 而不用）。都已取得使用者同意。不加 pgTAP，不加 Prisma。
- 修改慣例：docs/conventions/react-patterns.md「API 與資料取得」改為各功能以 `api.http.ts` 透過 `lib/apiClient.ts` 實作，`lib/auth.ts` 同理；「套件」表加上 hono 相關套件。
- 外部系統：
  - 使用者在 Supabase 後台建立 dev 專案與驗證用專案，dev 專案關閉「註冊需驗證 email」。
  - dev 專案的 Auth 信件範本改成連到前端網址（不出現 supabase.co），重設連結有效時間設為 30 分鐘。
- 對其他 issue 的影響：#29、#38 的工作改為填入本 change 定好的介面；#28、#31–#36、#39 的前端改用 `/api/v1`。
- 規格差異（只回報，不在本 change 修改 docs/specs）：見 design.md Open Questions，已回報的在 #54，新的另外補充。
