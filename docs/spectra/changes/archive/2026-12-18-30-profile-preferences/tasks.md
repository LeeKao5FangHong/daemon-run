## 1. 共用換算與時區函式（不依賴 #21、#28）

- [x] 1.1 依「先做純函式，後端與登入完成後再接畫面」與「單位換算放在 lib，useUnits 放在 features/user」，在 `src/lib/units.ts` 實作 `formatDistance`、`formatPace`、`formatSpeed`、`formatWeight`、`kgToLb`、`lbToKg`，滿足 Unit system switch applies site-wide (FR-PROF-04) 的換算部分：5000 m 在英制顯示 `3.11` `mi`、配速以 `/mi` 結尾；回傳 `{ value, unit }`，無資料回傳 `null`（PR #65 review）。驗證：`src/lib/units.test.ts` 的 `AC-PROF-04 5 km 在英制顯示 3.11 mi，配速以 /mi 顯示`，以及 design.md Implementation Contract 表格中每一列的範例。（AC-PROF-04）
- [x] 1.2 在 `src/lib/timezone.ts` 實作 `getBrowserTimeZone`、`listTimeZones`、`formatDateTime`、`toLocalDate`，滿足 Display in the user's timezone and units (NFR-COM-10)：2026-12-06T16:30:00Z 在 Asia/Taipei 顯示 `2026-12-07 00:30`，當地日期 `2026-12-07`；`listTimeZones` 依「時區清單使用 Intl.supportedValuesOf」回傳 IANA 名稱。驗證：`src/lib/timezone.test.ts`。（NFR-COM-10）
- [x] 1.3 單位與時區的顯示文字（km、mi、/km、/mi、km/h、mph、kg、lb、—）放進 `src/locales/zh-TW.ts` 的 `units`，函式不寫死文字。驗證：1.1、1.2 的測試通過，且 `src/lib/units.ts` 的字串常值沒有中文（註解除外）。（NFR-COM-11）

## 2. 型別、驗證規則與共用輸入元件（不依賴 #21、#28）

- [x] 2.1 安裝技術選型已列的 `zod`、`react-hook-form`、`@hookform/resolvers`，`@hookform/resolvers` 已經使用者同意，在 PR 說明它是 React Hook Form 接 Zod 用的官方配套，並加進 `docs/conventions/react-patterns.md` 的「套件」表。驗證：`npm run typecheck` 通過，「套件」表有這一列。若 #21 已先合併並安裝 `zod`，只補缺的套件。
- [x] 2.2 單位與活動類型沿用 #21 的 `src/types/enums.ts`；`Gender` 暫放 `src/types/user.ts`，#64 加上 profiles.gender 後移到 `enums.ts`。`UserProfile`、`UpdateProfileInput` 等 API 型別在第 3 組定義。驗證：`npm run typecheck` 通過。
- [x] 2.3 依「表單驗證用共用 Zod schema」，在 `src/features/user/schemas.ts` 定義 `profileFormSchema`、`preferencesFormSchema`，滿足 View and edit profile fields (FR-PROF-01) 與 Weekly goal count (FR-PROF-06) 的範圍：體重 20–200、身高 100–250、暱稱不可空白、每週目標 1–7 的整數。驗證：`schemas.test.ts` 的 `AC-PROF-03 體重 0、500 或身高 300 時驗證失敗並回傳範圍錯誤`，加上 20、200、100、250 的邊界案例。（AC-PROF-03）
- [x] 2.4 依「英制體重輸入換算後存 kg」在 `src/features/user/components/` 實作 `WeightInput`，與 `formatWeight` 共用 `roundToTenth`：公制顯示 kg，英制顯示 lb，送出值一律是 kg、四捨五入到小數 1 位。驗證：`WeightInput.test.tsx` 中英制輸入 150 lb 送出 68.0 kg。
- [x] 2.5 實作 `TimezoneSelect`（沒有值時預選瀏覽器時區）、`UnitSystemPicker`（公制／英制），放 `src/features/user/components/`；共用元件 `ActivityTypePicker`（健走、跑步、自行車），滿足 Timezone defaults to the browser and can be changed (FR-PROF-03) 與 Default activity type preference (FR-PROF-05) 的輸入部分。每個元件都有 label，可用鍵盤操作，選取狀態不只靠顏色。`UnitSystemPicker` 與 `ActivityTypePicker` 共用新的 `RadioGroup`（原生 radio，選取時加勾號）。驗證：各元件的 `.test.tsx` 用 `getByRole`、`getByLabelText` 操作並斷言 `onChange` 的值。（FR-PROF-03、05，NFR-COM-06）

## 3. 會員資料 API 與 Hook（依 #70 的 /api/v1/me/profile，2026-12-09 更新）

- [x] 3.1 確認 #55（或後續 migration）的 profiles 已有 `gender`、`height_cm`，體重限制改為 20–200，並移除 `avatar_url`、`birth_year`；沒有的話停下來回報，不自行修改 #21 的 migration。驗證：#70 合併後 `src/types/api/account.ts` 的 `profileSchema` 有 `gender`、`heightCm`，`weightKgSchema` 為 20–200，沒有頭像與出生年。（design.md Open Questions 1）
- [x] 3.2 依「會員資料 API 透過 /api/v1/me/profile」，在 `src/features/user/api.ts` 定義 `UserApi` 並匯出 `userApi`，`api.http.ts` 以 `apiClient` 呼叫 `GET /me/profile`、`PATCH /me/profile`（只送要改的欄位），回應用 `profileSchema` 驗證；型別沿用 `src/types/api/account.ts` 的 `Profile`、`UpdateProfileRequest`。驗證：`api.http.test.ts` 以 `vi.spyOn(apiClient, …)` 確認路徑、請求本文與回傳值；`grep -rn "supabase" src/features/user` 沒有結果。（NFR-COM-02）
- [x] 3.3 依「儲存後以回應更新快取」與「單位偏好從 useProfile 推導，不另建 Context」實作 `useProfile`：讀取用 `userKeys.profile()`，更新成功後 `setQueryData` 寫入回應。驗證：`useProfile.test.tsx` 的 `NFR-PROF-01 儲存後不重新整理就能讀到新值`，用 `vi.spyOn(userApi, 'updateProfile')`。（Saved changes reflect within one second (NFR-PROF-01)）
- [x] 3.4 實作 `useUnits`，回傳已帶入使用者單位與時區的格式化函式，profile 還沒載入時用公制與瀏覽器時區；由 `src/features/user/index.ts` 匯出。驗證：`useUnits.test.tsx` 的 `AC-PROF-04 unitSystem 改為 imperial 後 formatDistance(5000) 回傳 3.11 mi`（`{ value: '3.11', unit: 'mi' }`）。（AC-PROF-04）
- [x] 3.5 依任務 2.2 的規劃，`Gender` 改用 `src/types/enums.ts` 的 `genderSchema`，移除暫放的 `src/types/user.ts` 並更新引用（`schemas.ts`、`RegisterProfileForm`）。驗證：`npm run typecheck` 通過；`src/types/user.ts` 不存在。
- [x] 3.6 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test` 全部通過。

## 4. 個人資料頁與偏好設定頁（依賴 #28）

- [x] 4.1 實作 `ProfileForm` 與 `ProfilePage`，滿足 View and edit profile fields (FR-PROF-01)：可檢視與編輯暱稱、性別、身高、體重、時區；錯誤顯示在欄位下方並以 `aria-describedby` 關聯；有錯誤或送出中時儲存按鈕停用。驗證：`ProfilePage.test.tsx` 的 `AC-PROF-03 體重輸入 0 或 500、或身高輸入 300 時顯示範圍錯誤且無法儲存`（斷言 `updateProfile` 沒有被呼叫）。（AC-PROF-03，NFR-COM-06）
- [x] 4.2 依「頁首不顯示暱稱，路由接上 #28 的版面」，不修改 `AppShell`；依 AC-PROF-01（PR #61 修改後）實作：儲存暱稱後個人資料頁立即顯示新暱稱，重新整理（重新讀取 profile）後仍為新暱稱。驗證：`ProfilePage.test.tsx` 的 `AC-PROF-01 暱稱改為「小明」並儲存後個人資料頁立即顯示，重新讀取後仍為「小明」`。（AC-PROF-01）
- [x] 4.3 滿足 Weight change applies only to later records (FR-PROF-02)：儲存體重只呼叫 `updateProfile({ weightKg })`，不呼叫任何紀錄重算 API，也不讓紀錄相關的 Query 失效。驗證：`ProfilePage.test.tsx` 的 `AC-PROF-02 體重改為 65 kg 只更新個人資料，不重算舊紀錄`；後端的熱量快照由 #21 的資料庫測試涵蓋，在 PR 說明。（AC-PROF-02）
- [x] 4.4 滿足 Timezone defaults to the browser and can be changed (FR-PROF-03)：個人資料頁選擇其他時區並儲存後，送出的是選取的 IANA 名稱。驗證：`ProfilePage.test.tsx` 的 `FR-PROF-03 選擇 America/New_York 並儲存後送出該時區`。（FR-PROF-03）
- [x] 4.5 單位與預設活動類型放進設定頁的「個人偏好設定」區塊（`PersonalSettings`，#114 把設定改成可展開的區塊後，獨立的 `PreferencesPage` 沒有入口而移除），用分隔線和動畫、深色模式隔開；選項沿用紀錄總覽的 `SegmentedControl`（移到 `src/components/`），預設活動選中時底塊用該運動的顏色；選了就儲存，只送出改的那一項。滿足 Unit system switch applies site-wide (FR-PROF-04)、Default activity type preference (FR-PROF-05)。每日目標（FR-PROF-06）改由 #124／PR #126 的「設定目標」區塊完成。驗證：`PersonalSettings.test.tsx` 的 `AC-PROF-04 切換為英制後只更新 unitSystem，距離改顯示 mi`、`FR-PROF-05 預設活動類型改為跑步並儲存`、兩個 `NFR-COM-08` 測試。（AC-PROF-04、FR-PROF-05）
- [x] 4.6 兩個頁面處理載入與錯誤：超過 300 ms 顯示載入中，失敗以一般用語說明並提供重試，不顯示錯誤碼；儲存失敗時保留輸入值。驗證：`ProfilePage.test.tsx` 的 `NFR-COM-08 載入失敗顯示重試按鈕，按下後重新讀取`。（NFR-COM-08）
- [x] 4.7 設定入口由 #114 的 `/profile` 設定頁與電腦版設定視窗提供，不另開 `/preferences` 路由；「個人偏好設定」區塊改為展開時才載入（`isLazy`），和「設定目標」一樣。驗證：`SettingsSections`、`ProfilePage.test.tsx` 通過。

## 5. 收尾檢查

- [x] 5.1 NFR-COM 檢查：寬 360 px 不破版、沒有水平捲軸（NFR-COM-05）；鍵盤可以操作所有欄位與按鈕，焦點看得見（NFR-COM-06）；介面文字都在 `src/locales/zh-TW.ts`（NFR-COM-11）；數值依使用者單位與時區顯示（NFR-COM-10）。驗證：手動在瀏覽器 DevTools 360 px 下檢查並記錄在 PR。 結果（2026-12-18）：以 360 px 截圖確認設定各區塊不破版、沒有水平捲軸（PR #144 截圖）；欄位與按鈕是原生 input、button 與 radio，可用鍵盤操作並有 focus 樣式；介面文字都在 zh-TW.ts；距離、體重依 useUnits 顯示。
- [x] 5.2 每條 AC（AC-PROF-01..05）至少一個測試，名稱以 AC 編號開頭。驗證：`grep -rn "AC-PROF-0" src` 能找到 01 到 05。 結果：AC-PROF-01～04 在 ProfilePage、PersonalSettings、useUnits、units、schemas 的測試；AC-PROF-05、06 在 #124 的 GoalSettings 測試。
- [x] 5.3 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test` 全部通過。 結果：lint、format:check、typecheck 通過；npm run test 1142／1144，失敗的兩個是元件展示頁測試，#144 合併前的 dev 也失敗，與本 change 無關。
