## Context

- 規格：`docs/specs/01-member/profile.md`（FR-PROF-01..06、NFR-PROF-01、AC-PROF-01..05），PR #48 合併後的版本：性別、身高必填，體重 20–200 kg，沒有頭像與出生年。
- 目前 `dev` 只有專案骨架：`src/app/`（App、router、providers）、`src/locales/zh-TW.ts`，`features/user/` 是空的，還沒有安裝 Zod、React Hook Form、`@supabase/supabase-js`。
- #21（PR #55，已合併）提供 `src/lib/apiError.ts`、`src/types/enums.ts`；#70（#64，2026-12-09 合併）把 profiles 對齊新規格，並提供 `/api/v1/me/profile` 與 `src/types/api/account.ts`。
- #28（進行中）負責登入、App 版面、頁首與路由保護。
- 設計稿 #22 還沒交付，本 change 只用 Tailwind 與 `src/styles/index.css` 既有的設計變數排出可用的畫面，套用設計稿另開 issue。

## Goals / Non-Goals

**Goals:**

- 個人資料頁與偏好設定頁可以檢視、編輯、驗證、儲存，儲存後 1 秒內全站反映。
- 提供全站共用的單位換算、數值格式化與時區顯示函式，#33、#34、#35 直接使用。
- 每條 AC 至少一個測試，測試名稱帶 AC 編號。

**Non-Goals:**

- 頭像與出生年：已決定不做（#47）。
- 修改信箱、修改密碼、刪除帳號：#39；修改信箱 MVP 不做。
- 每週目標的其他設計方式（總目標、每日目標）：規格標為待討論。
- 每週目標的變更紀錄：等 #54 A 類決定，本 change 不自行新增（見 Open Questions 2）。
- 熱量計算與體重快照：後端 #21、#29 負責。
- 登入、App 版面、頁首、路由保護：#28 負責。
- 套用設計稿：#22 交付後另開 issue。
- 通知設定：屬於 05 通知（#37）。

## Decisions

### 單位換算放在 lib，useUnits 放在 features/user

純換算與格式化函式（`formatDistance`、`formatPace`、`formatSpeed`、`formatWeight` 等）放在 `src/lib/units.ts`，時區函式放在 `src/lib/timezone.ts`，不依賴 React 與任何功能，好寫單元測試。

格式化函式回傳數字與單位分開的 `{ value, unit }`，沒有資料時回傳 `null`，直接對應 `StatValue` 的 `value`、`unit` props：單位用小字，「—」由 `StatValue` 統一顯示（PR #65 review）。kg 換 lb 後取小數 1 位的規則寫成 `roundToTenth`，`formatWeight` 與 `WeightInput` 共用。

`useUnits` 要讀使用者的單位偏好，偏好來自 `features/user` 的 `useProfile`。`naming-and-structure.md` 規定 `src/hooks/` 不能引用 `features/`，所以 `useUnits` 放在 `src/features/user/hooks/`，由 `features/user/index.ts` 匯出，其他功能用 `import { useUnits } from '@/features/user'`。

- 替代方案：`useUnits` 放 `src/hooks/`、由呼叫端傳入 `unitSystem`。每個呼叫端都要先取 profile，重複又容易漏，不採用。

### 單位偏好從 useProfile 推導，不另建 Context

`react-patterns.md` 的狀態表提到「單位與時區偏好」可以放 Context，但同一份文件也規定伺服器資料不能複製到 Context。單位、時區都存在 profiles，所以 `useUnits` 直接讀 `useProfile` 的 Query 結果；TanStack Query 已經在全站共用同一份快取，不需要再包一層 Context。

### 會員資料 API 透過 /api/v1/me/profile（2026-12-09 依 #70 更新）

原本規劃直接讀寫 profiles 表；#70（#64）合併後，前端一律透過 `/api/v1`（`lib/apiClient.ts`，登入憑證在 HttpOnly Cookie），所以改為：`src/features/user/api.ts` 定義 `UserApi`（`getProfile`、`updateProfile`），`api.http.ts` 呼叫 `GET /me/profile`、`PATCH /me/profile`（只送要改的欄位），回應用 `src/types/api/account.ts` 的 `profileSchema` 驗證。欄位名稱已是 camelCase，不用轉換。

- 型別沿用 `src/types/api/account.ts`：`Profile`、`UpdateProfileRequest`，不另外定義，避免和後端不一致。
- `Gender` 改用 `src/types/enums.ts` 的 `genderSchema`，移除暫放的 `src/types/user.ts`（任務 2.2 原本的規劃）。
- 改版前建立的舊帳號 `gender`、`heightCm` 可能是 `null`；個人資料頁（第 4 組）以空白顯示並要求填寫。
- 還沒建立角色時 `GET /me/profile` 回傳 `profile_required`；#28 的 `AuthGuard` 會先導向建立角色，個人資料頁不會遇到，照一般錯誤處理。
- `useProfile` 也會給 #39 用（`deletionRequestedAt` 判斷是否在待刪除期間）。

### 儲存後以回應更新快取

`updateProfile` 回傳更新後的整筆資料，mutation 成功後用 `queryClient.setQueryData(userKeys.profile(), …)` 直接寫進快取，所有用 `useProfile` 的畫面同一輪 render 就更新，符合 NFR-PROF-01 的 1 秒內反映，也不用多打一次 API。不用 optimistic update：儲存失敗時畫面不會先變再變回來。

### 表單驗證用共用 Zod schema

`src/features/user/schemas.ts` 定義 `profileFormSchema`、`preferencesFormSchema`：暱稱去空白後不可空白，性別 male／female／undisclosed，身高 100–250，體重 20–200，每週目標 1–7 的整數。表單用 React Hook Form 加 `zodResolver`，錯誤訊息 key 指向 `locales`。單位與活動類型沿用 #21 的 `src/types/enums.ts`（`unitSystemSchema`、`activityTypeSchema`）。profiles 還沒有 gender 欄位，性別的值陣列暫放 `src/types/user.ts`，`genderSchema` 寫在 `schemas.ts`；#64 加上欄位後移到 `enums.ts`。#28 的建立角色畫面也要做同樣的檢查，之後可以共用這份 schema。

### 時區清單使用 Intl.supportedValuesOf

`TimezoneSelect` 的選項用 `Intl.supportedValuesOf('timeZone')`，預設值用 `Intl.DateTimeFormat().resolvedOptions().timeZone`。NFR-COM-04 支援的最新兩版 Chrome、Safari、Edge 都有這個 API，不需要另裝時區套件。日期時間格式化用 `Intl.DateTimeFormat` 加 `timeZone` 選項。

### 英制體重輸入換算後存 kg

`WeightInput` 在英制時顯示 lb，送出前換回 kg，四捨五入到小數 1 位（profiles.weight_kg 是 numeric(5, 1)）。驗證一律在換回 kg 之後做，避免兩套範圍不一致。英制時錯誤文字要寫什麼還沒定（Open Questions 3），在決定前先沿用 AC-PROF-03 的「請輸入 20–200 kg」。身高一律用 cm（Open Questions 4）。

### 頁首不顯示暱稱，路由接上 #28 的版面

頁首、App 版面、登入保護都由 #28 建立。本 change 只在 `src/app/router.tsx` 新增 `/profile`（ProfilePage）與 `/preferences`（PreferencesPage），掛在 #28 的受保護路由底下。如果本 change 先於 #28 完成，路由先不掛登入保護，在 PR 說明，等 #28 合併後補上。

使用者決定頁首不顯示暱稱（2026-12-06），不修改 #51 的 `AppShell`。AC-PROF-01 已由 #60（PR #61）改為「個人資料頁立即顯示『小明』；重新整理後仍為『小明』」，本 change 依新的 AC 實作與測試。

### 先做純函式，後端與登入完成後再接畫面

`lib/units.ts`、`lib/timezone.ts`、schema 與共用輸入元件不依賴 #21、#28，可以先做。`api.supabase.ts` 需要 #21 的 `lib/supabase.ts` 與修正後的 profiles 欄位；頁面與頁首需要 #28。tasks.md 依這個順序分組。

## Implementation Contract

**型別**

```ts
// 來自 src/types/api/account.ts（#70），前後端共用
type Profile = {
  id: string;
  email: string;
  nickname: string;
  gender: Gender | null; // 舊帳號可能為 null
  heightCm: number | null; // 舊帳號可能為 null
  weightKg: number;
  timezone: string; // IANA
  unitSystem: UnitSystem; // 'metric' | 'imperial'
  defaultActivityType: ActivityType; // 'walk' | 'run' | 'ride'
  weeklyGoalCount: number; // 1–7
  deletionRequestedAt: number | null; // #39 使用
};

type UpdateProfileRequest = Partial<{
  nickname: string;
  gender: Gender;
  heightCm: number;
  weightKg: number;
  timezone: string;
  unitSystem: UnitSystem;
  defaultActivityType: ActivityType;
  weeklyGoalCount: number;
}>;

type UserApi = {
  getProfile(): Promise<Profile>; // GET /me/profile
  updateProfile(input: UpdateProfileRequest): Promise<Profile>; // PATCH /me/profile
};
```

**Hook**

- `useProfile()` 回傳 `{ profile, isLoading, error, refetch, updateProfile, isUpdating, updateError }`；Query key 為 `userKeys.profile()`。
- `useUnits()` 回傳 `{ unitSystem, timezone, formatDistance, formatPace, formatSpeed, formatWeight, formatDateTime }`，已帶入使用者的單位與時區；profile 還沒載入時用公制與瀏覽器時區。

**共用函式（`src/lib/units.ts`、`src/lib/timezone.ts`）**

| 函式                                       | 公制範例                | 英制範例                 | 無資料 |
| ------------------------------------------ | ----------------------- | ------------------------ | ------ |
| `formatDistance(distanceM, unitSystem)`    | 5000 → `5.00` `km`        | 5000 → `3.11` `mi`         | `null`    |
| `formatPace(speedMps, unitSystem)`         | 2.7778 → `6'00"` `/km`    | 2.7778 → `9'39"` `/mi`     | `null`    |
| `formatSpeed(speedMps, unitSystem)`        | 5.5556 → `20.0` `km/h`    | 5.5556 → `12.4` `mph`      | `null`    |
| `formatWeight(weightKg, unitSystem)`       | 60 → `60.0` `kg`          | 60 → `132.3` `lb`          | `null`    |
| `kgToLb`、`lbToKg`                         | 1 lb = 0.45359237 kg    |                          |        |
| `roundToTenth(value)`                     | 68.05 → 68.1            |                          |        |
| `formatDateTime(epochMs, timeZone)`        | `2026-12-07 00:30`（Asia/Taipei，輸入 2026-12-06T16:30:00Z） |  |        |
| `toLocalDate(epochMs, timeZone)`           | `2026-12-07`            |                          |        |
| `getBrowserTimeZone()`、`listTimeZones()`  | IANA 名稱               |                          |        |

1 mi = 1609.344 m。格式化函式的範例寫成「數字」「單位」，實際回傳 `{ value, unit }`。`null`、`undefined`、0 速度回傳 `null`，由 `StatValue` 顯示「—」，不顯示 0（design-system.md「數值顯示」）。這些函式只做顯示，不修改傳入的值，也不回寫資料庫。

**畫面**

- `ProfilePage` 用 `ProfileForm`：暱稱、性別、身高（cm）、體重（`WeightInput`）、時區（`TimezoneSelect`）。
- `PreferencesPage`：`UnitSystemPicker`、`ActivityTypePicker`、`WeeklyGoalInput`。
- 元件位置：`WeightInput`、`TimezoneSelect`、`UnitSystemPicker` 綁了使用者資料，放 `src/features/user/components/`（#28 的建立角色也在 `features/user`）；`RadioGroup` 與活動類型共用的 `ActivityTypePicker` 放 `src/components/`。元件改名配合 PR #65 review，規格元件表同步修改。
- 欄位錯誤顯示在欄位下方，並以 `aria-describedby` 關聯；有錯誤時儲存按鈕停用，送出中也停用。
- 載入超過 300 ms 顯示載入中；載入或儲存失敗以一般用語說明並提供重試，不顯示錯誤碼（NFR-COM-08）。儲存失敗時表單保留使用者輸入的值。
- 所有文字放在 `src/locales/zh-TW.ts` 的 `user.profile`、`user.preferences`、`units`。

**驗收**

- 每條 AC 至少一個測試，名稱以 AC 編號開頭；Hook 與元件測試用 `vi.spyOn(userApi, …)`，不連後端。
- AC-PROF-02 的熱量部分屬於後端，本 change 的測試驗證「儲存體重只呼叫 `updateProfile`，不呼叫任何重算」；後端行為由 #21 的資料庫測試涵蓋。
- AC-PROF-04 的「歷史列表」由 #33 實作；本 change 以 `formatDistance`、`formatPace` 的測試驗證 3.11 mi 與「/mi」，並驗證切換單位只更新 `unitSystem` 欄位。
- AC-PROF-05 的「上週仍算達成」由後端記錄（#70）；本 change 驗證目標改為 4 後只送出 `weeklyGoalCount: 4`。
- `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test` 全部通過。

**範圍**

- 在範圍內：上面列的型別、API、Hook、共用函式、元件、兩個頁面、路由與文字。
- 不在範圍內：見 Goals / Non-Goals。

## Risks / Trade-offs

- ~~[#55 的 profiles 欄位與新規格不同]~~ 已由 #70 解決。
- [#28 還沒開始，頁首與登入保護不存在] → 純函式與元件先做；頁面先掛在沒有保護的路由，PR 說明，#28 合併後補上。
- [英制體重來回換算有誤差]：例如輸入 150 lb 存成 68.0 kg，再顯示成 149.9 lb → 存值以 kg 為準，顯示時四捨五入到小數 1 位，接受 0.1 lb 的誤差。
- [jsdom 的 Intl 時區資料與瀏覽器可能不同] → 測試固定用 Asia/Taipei、UTC 這類穩定的時區，不依賴執行環境的預設時區。

## Migration Plan

不需要資料遷移。profiles 欄位的調整由 #21 處理（Open Questions 1）。回復時 revert 本 change 的 PR 即可。

## Open Questions

1. ~~#55 的 `public.profiles` 還是舊規格（有 `avatar_url`、`birth_year`，體重 20–300，沒有 `gender`、`height_cm`）。要由 #21 在合併前修正，還是本 change 另加 migration？~~ 已由 #70 解決。
2. ~~AC-PROF-05「上週仍算達成」需要每週目標的變更紀錄，等 #54 A 類決定。~~ 已由 #70 解決：`PATCH /me/profile` 改每週目標時，後端記錄這一週起的新目標。
3. 英制時體重的範圍與錯誤文字要用 lb 還是 kg？
4. 英制時身高是否改用呎、吋？
5. 暱稱是否有長度上限？
6. ~~頁首不顯示暱稱，AC-PROF-01 要改成什麼~~：已解決，#60（PR #61）改為「個人資料頁立即顯示『小明』；重新整理後仍為『小明』」。
7. 暫定的錯誤文字（規格沒寫，使用者同意先用，PR 說明中列出請設計確認）：「請輸入暱稱」「請選擇性別」「請選擇時區」「請輸入 1–7 次」。

## 後續調整（2026-12-17）

- #114 把設定改成可展開的區塊（帳號、個人資料、設定目標、通知、個人偏好設定），`/preferences` 與 `PreferencesPage` 沒有入口。單位與預設活動類型依使用者決定，放進「個人偏好設定」區塊，用分隔線隔開；選項用紀錄總覽的 `SegmentedControl`（第二個功能使用，依 naming-and-structure 移到 `src/components/`）。
- 原本只給 `PreferencesPage` 用的 `UnitSystemPicker`、`ActivityTypePicker`、`RadioGroup` 已無引用，一併移除。
- 「個人偏好設定」原本只有存在這台裝置的設定（動畫、深色模式）；單位與預設活動類型存在帳號，換裝置也會套用。
- 每日目標（FR-PROF-06）由 #124／PR #126 完成，取代原本的每週目標次數。
- 預設活動類型目前只能設定，開始紀錄的畫面還沒有讀取它（record 模組），需另外討論。
- `docs/specs/01-member/profile.md`「設定」一節仍寫四個區塊、「個人偏好設定」只有畫面動畫，與現況不同，需另開 docs PR 更新。
