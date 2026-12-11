## 涵蓋的規格

- `docs/specs/01-member/profile.md`：FR-PROF-01..06、NFR-PROF-01、AC-PROF-01..05
- `docs/specs/01-member/README.md`：User 的 nickname、gender、heightCm、weightKg、timezone、unitSystem、defaultActivityType、weeklyGoalCount
- `docs/specs/shared/nfr-common.md`：NFR-COM-01、02、03、04、05、06、08、09、10、11
- `docs/specs/shared/data-conventions.md`：內部存公制與 UTC，只在顯示時換算
- `docs/conventions/design-system.md`「數值顯示」：距離、配速、速度的顯示格式

Issue：#30

## Why

體重影響熱量，時區與單位影響全站的顯示，每週目標影響連續運動週數。這些值在註冊時填一次之後，使用者要能自己修改（FR-PROF-01..06）。歷史列表、詳情、趨勢（#33、#34、#35）都要依使用者的單位與時區顯示數值（NFR-COM-10），所以單位換算與時區顯示的共用函式要先做好，讓各頁共用同一套寫法。

## What Changes

- 新增個人資料頁 `ProfilePage`：檢視與編輯暱稱、性別、身高、體重、時區（FR-PROF-01、03）。
- 新增偏好設定頁 `PreferencesPage`：單位（公制／英制）、預設活動類型、每週目標次數 1–7（FR-PROF-04..06）。
- 表單驗證：體重 20–200 kg、身高 100–250 cm，超出範圍時顯示「請輸入 20–200 kg」或「請輸入 100–250 cm」，不能儲存（AC-PROF-03）。
- 儲存後 1 秒內反映在介面（NFR-PROF-01）。頁首不顯示暱稱（使用者決定），AC-PROF-01 已改為在個人資料頁顯示新暱稱（#60、PR #61）。
- 新增會員資料 API 介面 `userApi`（`getProfile`、`updateProfile`）與 `/api/v1/me/profile` 實作（#70），Hook `useProfile` 只呼叫介面。
- 新增共用的單位換算與格式化函式（距離、配速、速度、體重），以及 Hook `useUnits`，依使用者的單位偏好換算並格式化。資料庫數值不變（FR-PROF-04、AC-PROF-04）。
- 新增共用的時區函式：取得瀏覽器時區、依使用者時區把 UTC epoch 毫秒格式化成當地日期時間（FR-PROF-03、NFR-COM-10）。
- 輸入元件：`WeightInput`、`TimezoneSelect`、`UnitSystemPicker`（`features/user`），`ActivityTypePicker`、`RadioGroup`（共用）。
- 介面文字放在 `src/locales/zh-TW.ts`（NFR-COM-11）。

## Non-Goals

寫在 design.md 的「Goals / Non-Goals」。

## Capabilities

### New Capabilities

- `user-profile`：個人資料與偏好的檢視、編輯、驗證與儲存（FR-PROF-01..03、05、06，NFR-PROF-01）
- `unit-display`：依使用者單位與時區顯示數值的共用換算與格式化（FR-PROF-04、NFR-COM-10）

### Modified Capabilities

（無）

## 跨模組影響

| 模組     | 影響                                                             | 處理                                                           |
| -------- | ---------------------------------------------------------------- | -------------------------------------------------------------- |
| 會員     | 登入保護、App 版面由 #28 建立；頁首不顯示暱稱                    | 本 change 接上 #28 的版面與路由保護，不另建、不改 AppShell     |
| 運動紀錄 | 修改體重只影響之後的紀錄（FR-PROF-02、FR-KCAL-05）               | 由後端在計算時把體重存進快照（#21、#29），前端只更新 profiles   |
| 紀錄查閱 | 歷史列表、詳情、趨勢要依單位與時區顯示；連續運動週數讀每週目標   | #33、#34、#35 使用本 change 的 `useUnits` 與時區函式           |
| 紀錄編修 | 無                                                               | 無                                                             |
| 通知     | 時區決定通知發送時間                                             | 不需處理，通知由 #37、#40 讀 profiles.timezone                 |
| 徽章     | 無                                                               | 無                                                             |

## Open questions

1. ~~**#21 的 profiles 資料表還是舊規格**：PR #55 的 `public.profiles` 有 `avatar_url`、`birth_year`，體重限制 20–300，沒有 `gender`、`height_cm`。PR #48 合併後，規格已改為性別、身高必填，體重 20–200 kg。這個差異不在 #54 的清單裡。要由 #21 在合併前修正，還是由本 change 另加 migration？~~ 已由 #70（#64）解決：profiles 有 `gender`、`height_cm`，體重 20–200，移除頭像與出生年。
2. ~~**AC-PROF-05「上週仍算達成」需要目標變更紀錄**：目前只存目前的 `weeklyGoalCount`，#21 用目前的目標判斷過去每一週。這一項已列在 #54 的 A 類，等團隊決定。本 change 先只負責儲存每週目標，不自行加目標變更紀錄。~~ 已由 #70 解決：後端新增 `weekly_goal_changes`，`PATCH /me/profile` 改每週目標時記錄這一週起的新目標。
3. **英制下的體重範圍與錯誤文字**：`WeightInput` 要依單位顯示 kg 或 lb，但 AC-PROF-03 只寫了「請輸入 20–200 kg」。英制時要顯示 lb 的範圍（約 44–441 lb），還是一律顯示 kg 的範圍？
4. **英制下的身高**：規格只說體重依單位顯示，沒有提到身高。本 change 先一律用 cm，要確認英制時是否改用呎、吋。
5. **暱稱長度上限**：規格沒有寫，本 change 只檢查不可空白。

## Impact

- 新增：`src/features/user/`（components、hooks、api.ts、api.http.ts、schemas.ts、index.ts）
- 新增：`src/lib/units.ts`、`src/lib/timezone.ts` 與測試
- 新增：`src/components/` 的 `RadioGroup`、`ActivityTypePicker`
- 修改：`src/app/router.tsx`（新增 `/profile`、`/preferences`）、`src/locales/zh-TW.ts`、`src/types/enums.ts`（新增性別）
- 套件：使用技術選型已列的 React Hook Form、Zod；另加 `@hookform/resolvers`（React Hook Form 接 Zod 的官方配套，使用者已同意），加進 react-patterns.md 的「套件」表
- 相依：#21（`ApiError`）、#70（`/api/v1/me/profile`、`src/types/api/account.ts`）、#28（登入、App 版面、頁首）
