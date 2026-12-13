## 涵蓋的規格

| docs/specs 檔案 | 編號 |
| --- | --- |
| 01-member/README.md | User（gender、heightCm、weightKg 範圍、defaultActivityType 預設 walk）、WeeklyGoalChange |
| 01-member/auth.md | FR-AUTH-01..05、FR-AUTH-07、FR-AUTH-09、FR-AUTH-13（後端部分）、NFR-AUTH-02、AC-AUTH-03..06、AC-AUTH-07、AC-AUTH-11、AC-AUTH-12、AC-AUTH-13、AC-AUTH-14（後端部分）、AC-AUTH-15、AC-AUTH-16（後端部分） |
| 01-member/profile.md | FR-PROF-01、FR-PROF-02、FR-PROF-06、AC-PROF-01..03、AC-PROF-05（資料部分） |
| 01-member/account.md | FR-ACC-01..03、NFR-ACC-01、NFR-ACC-02、NFR-ACC-04、AC-ACC-01..04（只更新編號） |
| 03-record-view/trends.md | FR-TRD-06（只負責寫入每週目標變更紀錄，讀取屬於 #35） |
| 02-activity/README.md | Activity.title、Activity.mood、Tag、ActivityTag、參數（預設標題時段、標題上限 120 字、標籤名稱上限 20 字）、預設標題 |
| 02-activity/recording.md | FR-REC-13..15、AC-REC-10..14（後端部分） |
| 04-record-edit/record-edit.md | FR-EDIT-11、FR-EDIT-12、AC-EDIT-09..12（後端部分） |
| 03-record-view/history.md | FR-HIST-08、FR-HIST-09、AC-HIST-05、AC-HIST-06（資料部分） |
| shared/api-errors.md | 錯誤代碼（驗證碼相關代碼由本 change 決定） |

對應 GitHub issue #64。分支 `feat/64-align-member-api` 疊在 PR #55（#21）上，並已合入 PR #66（#54 的規格修改）；兩者合併到 dev 後再改到 dev 上。

2026-12-08 使用者決定把紀錄的標題、心情、標籤的後端併進本 change：PR #53（#52）把這三項改為 MVP，並註明要併進 #21 的 change，但 #21 封存時沒有併入，後端目前沒有這些欄位與資料表。

## Why

#21 的會員後端是照 #47 之前的規格做的。規格改版後，註冊改成兩段（先驗證信箱再建立角色）、忘記密碼改寄 6 位數驗證碼，個人資料多了性別與身高、移除了頭像、出生年與修改信箱，#21 的 API 與資料表都對不上。前端 #28、#30、#39 要照新規格做畫面，所以後端要先改好。紀錄的標題、心情、標籤在 PR #53 改為 MVP，#21 卻沒有實作，歷史列表（PR #59）與編修畫面也需要這些欄位，一併補上。

## What Changes

- **註冊改成兩段**（FR-AUTH-01..04、FR-AUTH-13）
  - **BREAKING** `POST /api/v1/auth/signup` 改為第一步：只收暱稱、信箱、密碼，建立未驗證的帳號並寄驗證信，不再登入、不再建立個人資料。已驗證的信箱回傳 `email_taken`（AC-AUTH-03）。
  - 新增重寄驗證信、以驗證連結完成驗證並登入的端點（AC-AUTH-05、06）。
  - 新增建立角色的端點：填性別、身高、體重與時區後建立個人資料；信箱未驗證或已建立過都拒絕（AC-AUTH-04、AC-AUTH-14）。
  - 目前使用者的回應加上「是否已建立角色」，前端據此決定導向建立角色或首頁。
  - Supabase Auth 開啟信箱驗證；密碼規則改為至少 8 碼且含英文與數字（FR-AUTH-05）。
- **忘記密碼改 6 位數驗證碼**（FR-AUTH-09）
  - **BREAKING** 取代 #21 的重設連結：申請驗證碼、驗證驗證碼、設定新密碼三個端點。
  - 驗證碼 30 分鐘有效、只能用一次、最多輸錯 3 次；輸錯時回傳剩餘次數；兩次申請須間隔 60 秒（AC-AUTH-11、12、15、16）。
  - Supabase Auth 的驗證碼長度從 8 改為 6。
  - 新增錯誤代碼取代 `reset_link_invalid`。
- **個人資料欄位**（FR-AUTH-02、05、FR-PROF-01）
  - **BREAKING** `profiles` 新增 `gender`、`height_cm`（100–250），體重範圍改為 20–200 kg，移除 `birth_year`、`avatar_url`；`GET/PATCH /me/profile` 跟著改。
- **每週目標變更紀錄**（FR-PROF-06、FR-TRD-06、AC-PROF-05）：新增資料表；建立角色時寫第一筆，修改每週目標時寫一筆。
- **紀錄的標題、心情、標籤**（FR-REC-13..15、FR-EDIT-11、12、FR-HIST-08、09）
  - `activities` 新增 `title`（必填，1–120 字）、`mood`（happy／neutral／sad，選填）；既有紀錄以預設標題補上。
  - 新增 `tags`、`activity_tags` 資料表（只看得到自己的）。
  - 新增手動紀錄與匯入 GPX 可帶標題、心情、標籤；沒帶標題時存預設標題「{時段}的{活動類型}」（AC-REC-10、11）。
  - 編修可改標題、心情、標籤：不重算、留下編修紀錄；改類型或開始時間不改標題（AC-EDIT-09、11、12）。
  - 新增標籤的搜尋、建立（同名不分英文大小寫時回傳既有標籤）、刪除（從所有紀錄移除）端點（AC-REC-13、14、AC-EDIT-10）。
  - 列表回傳標題與心情、可依標籤多選篩選；詳情另回傳標籤（AC-HIST-05、06）。
- **移除不再需要的功能**
  - **BREAKING** 刪除 `PUT /me/email`、`PUT/GET /me/avatar` 與相關程式、測試，移除 `avatars` bucket 與政策。
- **登入狀態保持 30 天**（FR-AUTH-07）：確定為「最後一次使用後 30 天」，與 #21 目前的做法相同，寫進 spec。
- **編號更新**：Spectra spec、測試名稱與程式註解中舊的 FR-ACC、AC-ACC、FR-PROF、AC-PROF 編號改成新編號。
- **信件範本**：驗證信與驗證碼信的範本檔；雲端專案要等接上自訂寄信服務（#40）才能套用。

## Non-Goals

- 註冊、個人資料、帳號設定的畫面（#28、#30、#39）；標題、心情、標籤的輸入與顯示畫面（#31、#33、#36、PR #59）。
- 選定與接上寄信服務（#40）；NFR-AUTH-06（1 分鐘內送達）取決於寄信服務，不在本 change 驗收。
- 連續運動週數讀取每週目標變更紀錄（#35）。
- 期滿刪除帳號與清除紀錄的排程（#39）。
- Google、Apple 登入（FR-AUTH-12，後續）、已登入裝置管理（FR-AUTH-11，後續）。

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `auth-api`: 註冊改為兩段並驗證信箱、新增建立角色、忘記密碼改 6 位數驗證碼、未驗證信箱登入的提示、登入 30 天的算法、移除修改信箱、帳號相關編號更新。
- `api-endpoints`: 個人資料欄位改版並記錄每週目標變更、移除頭像端點、刪除帳號相關 AC 編號更新；紀錄新增、編修、列表、詳情加上標題、心情、標籤，新增標籤端點。
- `data-schema`: 只能讀自己資料的規則擴及標籤、紀錄與標籤的對應、每週目標變更紀錄。

## 跨模組影響

- 會員：本 change 的範圍。
- 運動紀錄：熱量用的體重 → 不需處理（只改輸入範圍，計算方式不變；既有紀錄的快照不變）。新增紀錄的標題、心情、標籤 → 需處理 → 本 change 實作後端，#31 做畫面。
- 紀錄查閱：連續運動週數 → 需處理 → 本 change 寫入 WeeklyGoalChange，#35 讀取。列表與詳情的標題、心情、標籤與標籤篩選 → 需處理 → 本 change 提供 API，#33、PR #59 使用（回應只新增欄位，相容）。
- 紀錄編修：標題、心情、標籤的修改與刪除標籤 → 需處理 → 本 change 提供 API，#36 做畫面。
- 通知：修改信箱的通知觸發點 → 不需處理（#21 沒有建立這類觸發點）；通知設定 schema 不變。
- 徽章：無。

## Open Questions

以下是規格沒有寫、由使用者在 2026-12-08 決定的行為；本 change 照決定實作，結論要另開 docs PR 補進 `docs/specs`：

- 信箱未驗證的帳號以正確密碼登入時，回傳新的錯誤代碼 `email_not_verified`，畫面提示先驗證並可重寄。
- 已註冊但未驗證的信箱再送一次註冊第一步時，刪除舊的未驗證帳號，用新填的資料重建並寄新驗證信；只有已驗證的信箱回傳 `email_taken`。
- 驗證連結與驗證碼共用 Supabase 的有效時間設定，所以驗證連結也是 30 分鐘。
- FR-AUTH-07 採「最後一次使用後 30 天」（#64 的驗收條件要求寫進 `docs/specs`）。
- 新增的錯誤代碼（驗證碼、驗證連結、未驗證、未建立角色）要補進 `docs/specs/shared/api-errors.md`。

## Impact

- 資料庫：supabase/migrations/ 新增 migration（profiles 欄位、weekly_goal_changes、忘記密碼驗證碼紀錄、移除頭像政策、查詢信箱狀態的函式）。
- API：supabase/functions/api/routes/auth.ts、supabase/functions/api/routes/account.ts、supabase/functions/api/services/auth.ts、supabase/functions/api/services/account.ts、supabase/functions/api/deps.ts、supabase/functions/api/session.ts。
- 紀錄 API：supabase/functions/api/routes/activities.ts、supabase/functions/api/services/activityReads.ts、supabase/functions/api/services/activityWrites.ts、supabase/functions/_shared/createActivity.ts、supabase/functions/_shared/changeActivity.ts、supabase/functions/_shared/activityStore.ts，以及新的標籤路由與服務。
- 共用型別：src/types/api/activities.ts、src/types/api/auth.ts、src/types/api/account.ts、src/types/api/errors.ts、src/types/enums.ts。
- Supabase 設定：supabase/config.toml 的 Auth 區段、supabase/templates/。
- 測試：supabase/tests/auth.test.ts、supabase/tests/profileAndNotifications.test.ts、supabase/tests/accountDeletion.test.ts、supabase/tests/createManual.test.ts、supabase/tests/importGpx.test.ts、supabase/tests/updateActivity.test.ts、supabase/tests/readActivities.test.ts、supabase/tests/rls.test.ts、supabase/tests/helpers/api.ts。
- Spectra spec：docs/spectra/specs/auth-api/spec.md、docs/spectra/specs/api-endpoints/spec.md、docs/spectra/specs/data-schema/spec.md（archive 時合併）。
- 前端：#28、#30、#39 改用新的端點與欄位；目前前端還沒有呼叫這些端點的程式。
