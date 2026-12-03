## 涵蓋的規格

| docs/specs 檔案 | 編號 |
| --- | --- |
| shared/data-conventions.md | 實體關聯、ParamSet |
| shared/nfr-common.md | NFR-COM-02、NFR-COM-03、NFR-COM-10、NFR-COM-12 |
| 01-member/README.md | User、UserSession 資料模型 |
| 01-member/account.md | FR-ACC-03、FR-ACC-04、AC-ACC-04、AC-ACC-05 |
| 02-activity/README.md | Activity、TrackPoint、Segment、EffortSnapshot 資料模型與參數 |
| 02-activity/recording.md | FR-REC-01..04、FR-REC-06、NFR-REC-01、NFR-REC-03、AC-REC-02、AC-REC-03、AC-REC-04、AC-REC-06 |
| 02-activity/calories.md | FR-KCAL-05、FR-KCAL-06、MET 表 |
| 02-activity/effort.md | FR-EFF-04、FR-EFF-05、AC-EFF-04（流程部分）、AC-EFF-05、強度係數表 |
| 03-record-view/README.md | DailySummary 資料模型 |
| 03-record-view/history.md | AC-DTL-04（資料層部分） |
| 03-record-view/trends.md | FR-TRD-01..06、AC-TRD-01..07 |
| 04-record-edit/record-edit.md | FR-EDIT-01..08、NFR-EDIT-02、ActivityEdit 資料模型、AC-EDIT-01..08 |
| 05-notification/notification.md | Notification、NotificationPref 資料模型 |
| 06-badge/badge.md | Badge、UserBadge、BadgeGrantLog 資料模型、FR-BADGE-04（只預留呼叫點） |

對應 GitHub issue #21。前置：#3（PR #18，Vite 專案）、#16（PR #17，技術選型：後端採 Supabase）。兩個 PR 尚未合併進 `dev`。

## Why

各模組的 feat issue（#28–#40）都要讀寫同一批資料表，而且紀錄、編修、趨勢的前端 issue 大多只標前端，後端端點沒有歸屬。如果各自建表、各自寫端點，migration 會衝突，權限與錯誤格式也會不一致。努力值只能在後台使用（FR-EFF-05），必須從權限層擋住。所以這次一次建好全部 MVP 資料表、權限、參數版本與後端 API 端點，之後的前端與計算工作才能平行開發。

## What Changes

- 新增 Supabase migration，依各模組資料模型建立 MVP 全部資料表：會員個人資料（搭配 Supabase Auth）、Activity、TrackPoint（欄式 JSON）、Segment、EffortSnapshot、ParamSet、DailySummary、ActivityEdit、Notification、NotificationPref、Badge、UserBadge、BadgeGrantLog。
- 時間欄位一律用 `timestamptz`，由前端 API 層轉成 epoch 毫秒。
- 每張使用者資料表都開 RLS，登入者只能讀寫自己的資料（NFR-COM-02、NFR-COM-03）；努力值與 ParamSet 放在不對外開放的 `internal` schema，前端讀不到（FR-EFF-05）。
- 軌跡存成 `activity_tracks` 表的欄式 jsonb；資料庫欄位用 snake_case，API 層轉成 camelCase；列舉值用 text 加 check，前端以 Zod 在 `src/types/enums.ts` 定義。
- 新增 ParamSet 初版 seed（FR-KCAL-06）。
- 計算採「Edge Function 用純 TypeScript 模組計算，再呼叫一支 Postgres function 在單一交易內寫入」。本 change 只定計算模組的介面並放回傳固定值的暫時實作；真正的熱量與努力值公式由 #29 完成，徽章判斷由 #38 完成，端點預留呼叫點。
- 新增後端 API 端點：
  - 紀錄寫入（Edge Function）：新增手動紀錄、匯入 GPX、編修並重算、隱藏／取消隱藏、刪除／還原（FR-REC-01..04、FR-EDIT-01..08、FR-EFF-04）。隱藏、取消隱藏、刪除、還原都重算當日後續紀錄。
  - 趨勢讀取（Postgres function）：週／月總量與比較、每週熱量長條圖、個人紀錄與連續運動週數（FR-TRD-01..06）。
  - 帳號：刪除帳號（重新驗證密碼）與取消刪除（FR-ACC-03、FR-ACC-04）。
- 新增 `.env.example`、`src/lib/supabase.ts` 與連線說明。前端連線部分等 PR #18 合併後才做。
- 開發與測試連共用的雲端 dev 專案，另開一個驗證用專案確認 migration 能從頭跑完；測試全部用 Vitest。

## Non-Goals (optional)

見 design.md 的 Goals / Non-Goals。

## Capabilities

### New Capabilities

- `data-schema`: 資料表的存取邊界：使用者只能存取自己的資料，前端讀不到任何努力值欄位。
- `api-endpoints`: 紀錄寫入、趨勢讀取與帳號刪除的後端端點行為：輸入驗證、錯誤代碼、重算與彙總更新、併發修改保護。

### Modified Capabilities

（無）

## Impact

- 跨模組影響：
  - 會員：刪除帳號與取消刪除端點由本 change 提供（#39 的前端呼叫）。
  - 運動紀錄：新增與匯入端點由本 change 提供（#31、#32 的前端呼叫）；計算公式在 #29 填入計算模組介面。
  - 紀錄查閱：趨勢與個人紀錄的讀取函式由本 change 提供（#35）；列表與詳情直接查表（#33、#34）。
  - 紀錄編修：編修、隱藏、刪除、還原端點由本 change 提供（#36）。
  - 通知：只建表，端點與 Email 不在範圍（#37、#40）。
  - 徽章：只建表並預留判斷呼叫點（#38）。
- 新增檔案：supabase/config.toml、supabase/migrations/ 下的 migration、supabase/seed.sql、supabase/functions/ 下的 Edge Function 與共用模組、src/types/enums.ts、.env.example、src/lib/supabase.ts，以及 Vitest 資料權限與端點測試。
- 新增依賴：@supabase/supabase-js、supabase（CLI，devDependency）。安裝前取得使用者同意。不加 pgTAP。
- 外部系統：使用者在 Supabase 後台建立 dev 專案與驗證用專案，dev 專案關閉「註冊需驗證 email」。
- 對其他 issue 的影響：#29、#38 的工作改為填入本 change 定好的介面；#31、#32、#35、#36、#39 的後端端點由本 change 提供。
- 規格差異（只回報，不在本 change 修改 docs/specs）：
  - shared/data-conventions.md 寫「epoch 毫秒（UTC）」，資料庫改用 `timestamptz`。
  - 01-member/README.md 的 User.passwordHash 與 UserSession 由 Supabase Auth 管理。
  - Activity 需要新增併發控制用的 `version` 欄位（NFR-EDIT-02），規格資料模型沒有這個欄位。
  - FR-EFF-04 只寫編修、隱藏、刪除時重算；本 change 也在取消隱藏與還原時重算。
  - 04-record-edit/record-edit.md「可編輯的欄位」表寫隱藏不會重算，與 FR-EFF-04 看起來矛盾。
  - docs/conventions 沒有規定跨功能共用的 Zod schema 放哪裡（本 change 用 `src/types/enums.ts`）。
  - docs/conventions/react-patterns.md 的 Zod 仍標「待確認」，docs/spectra/config.yaml 在 `dev` 上仍寫「後端是否用 Supabase 未定」，等 PR #17 合併後更新。
