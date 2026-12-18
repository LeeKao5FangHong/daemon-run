每個任務的完成條件都包含 `npm run lint`、`npm run format:check`、`npm run typecheck` 通過，以及該任務列出的測試通過。標「依賴 #79」的任務要等 #79（`79-history-list-backend`）與其 docs PR 合併後才開始；標「依賴 #29」的任務要等 #29（熱量與努力值計算）在快照加上速度區間明細並合併後才開始。

## 1. 建立回傳型別（不等 #79，先給 #31 使用）

- [x] 1.1 createActivity 回傳建立結果：在 `src/features/history/types.ts` 定義 `CreatedActivity`（取自 `CreatedActivityResponse` 的 `activityId`、`kcal`、`brokenRecords`、`badges`），`ActivityApi.createActivity` 改為回傳它，`sampleActivityApi.createActivity` 回傳新 id、範例計算的 `kcal`、`brokenRecords: []`、`badges: []`。完成時 Creating an activity returns the calculated result 的範例實作部分成立。驗證：`api.sample.test.ts` 新增 `AC-REC-01 建立手動跑步回傳 activityId 與熱量`，並確認列表出現同一個 id。
- [x] 1.2 [after: 1.1] `useCreateActivity` 把 `CreatedActivity` 交給 `onSuccess`／`mutateAsync` 的呼叫端；`CreateRecordPage` 行為不變（顯示「建立成功」並返回），`CreateRecordPage.test.tsx` 中 `mockResolvedValue('new')` 改為回傳 `CreatedActivity` 物件。驗證：`CreateRecordPage.test.tsx` 全部通過、`npm run typecheck` 沒有 `createActivity` 回傳型別的錯誤。

## 2. 以現有端點實作 HTTP 版（activityApi 仍為範例）

- [x] 2.1 [after: 1.1] HTTP 實作放在 api.http.ts 並轉換欄位：新增 `src/features/history/api.http.ts` 的 `httpActivityApi`，以 `apiClient` 與 `activityDetailResponseSchema`、`tagListResponseSchema` 實作 `getActivity`、`getTags`，寫出 `toActivitySummary`、`toActivityDetail` 轉換（`hidden`→`isHidden`、`endedAt` 補算、`tags`→`tagNames`、`snapshot.weightKgUsed`→`weightKg`、`startT/endT`→`startAt/endAt`、`route` 為 null）。尚未實作的方法暫時丟出錯誤，`activityApi` 不切換。完成時 Activity detail is read from the API and mapped to frontend fields 成立（熱量明細除外，見 2.6）。驗證：`api.http.test.ts` 的 `AC-DTL-01 詳情數值與 API 相同`、`AC-DTL-03 編修紀錄新到舊含類型改前改後`、`AC-HIST-06 列表不含標籤、詳情有 tagNames`、`AC-DTL-04 他人紀錄丟出 404 not_found`。
- [x] 2.2 [after: 2.1] 建立紀錄時先以 POST /tags 取得標籤 id：`httpActivityApi.createActivity` 對每個標籤名稱呼叫 `POST /tags`，再以 `tagIds`、`elapsedSec = (endedAt - startedAt) / 1000` 呼叫 `POST /activities/manual`，用 `createdActivityResponseSchema` 驗證並回傳 `CreatedActivity`；`source` 不是 `manual` 時丟出錯誤。驗證：`api.http.test.ts` 的 `AC-REC-01 送出 elapsedSec 1800、distanceM 5000 並回傳建立結果`、`AC-REC-02 duration_too_short 丟出對應 ApiError`、`AC-REC-14 既有標籤名稱沿用回傳的 id`。
- [x] 2.3 [after: 2.2] 編修非手動紀錄時不送軌跡欄位：`updateActivity` 送 `PATCH /activities/{id}`（`version` 與 `changes`，標籤名稱先轉 id），`source` 不是 `manual` 時 `changes` 不含 `startedAt`、`elapsedSec`、`distanceM`、`ascentM`；`setHidden` 送 `POST /activities/{id}/hide` 或 `unhide`。完成時 Edits, hiding, deleting and restoring go through the API 的編修與隱藏部分成立。驗證：`api.http.test.ts` 的 `AC-EDIT-01 改類型送出 version 與 changes.type`、`AC-EDIT-02 GPS 與匯入紀錄不送軌跡欄位`、`AC-EDIT-08 409 丟出 conflict`；`EditRecordForm` 既有的 conflict 測試仍通過。
- [x] 2.4 [after: 2.3] `deleteTag` 送 `DELETE /tags/{id}`，204 時正常完成。驗證：`api.http.test.ts` 的 `AC-EDIT-10 刪除標籤送出 DELETE /tags/{id}`。
- [x] 2.5 [after: 2.4] 錯誤直接沿用 apiClient 的 ApiError，詳情沒有快照時視為錯誤：確認 Network and invalid responses surface as ApiError——網路失敗丟出 status 0、code `network`，回應不符 schema 或詳情 `snapshot` 為 null 時丟出 code `unknown`；`httpActivityApi` 不自行 catch。NFR-COM-08 檢查項：詳情頁與列表在 `network` 錯誤時以一般用語提示並提供重試、不顯示錯誤碼。驗證：`api.http.test.ts` 的 `NFR-COM-08 網路失敗丟出 network`、`NFR-COM-08 回應缺欄位丟出 unknown`、`NFR-COM-08 詳情沒有快照丟出 unknown`，並在 `ActivityDetailPage.test.tsx` 確認 `network` 錯誤顯示重試按鈕。
- [x] 2.6 [after: 2.5] 熱量明細使用 #29 的速度區間明細：`toActivityDetail` 把 #29 在快照新增的速度區間明細（速度範圍、分鐘數、MET、熱量）轉成 `kcalBreakdown`（分鐘數轉 `durationSec`），欄位以 #29 合併後的 `src/types/api/activities.ts` 為準，不從 `kcalByMet` 推算。（依賴 #29）驗證：`api.http.test.ts` 的 `AC-DTL-01 熱量明細每列有速度範圍、時長、MET，小計加總等於熱量`。
  - 完成：#29（PR #91）合併時，`toActivityDetail` 改為讀取 `snapshot.kcalBreakdown`。

## 3. 依賴 #79 的方法

- [x] 3.1 [after: 2.5] 依賴 #79 的方法在 #79 合併後實作——列表：`getActivities`（非 deleted）送 `GET /activities`，帶類型、`includeHidden`、`tagIds`、`cursor` 與 #79 新增的 `keyword`、`types`、`moods`、`minDistanceM`／`maxDistanceM`、`fromDate`／`toDate`、`sort`，回應以 #79 的 schema 驗證並轉為 `ActivityPage`。完成時 Activity list is read from the API with filters and cursor paging 成立。（依賴 #79）驗證：`api.http.test.ts` 的 `AC-HIST-01 第一頁 20 筆帶 nextCursor、第二頁 5 筆`、`AC-HIST-02 篩選跑步送出類型條件`、`AC-HIST-03 打開顯示已隱藏送出 includeHidden=true`、`AC-HIST-05 多選標籤以逗號送出 tagIds`。
  - 完成（2026-12-16）：條件由 `toListQuery` 轉成 #79 的參數；`fromDay`／`toDay`（台灣時間 00:00）轉成 `YYYY-MM-DD`，關鍵字去掉前後空白，預設排序與空條件不送。除上列測試外，另有 AC-HIST-09～16 的參數測試。
- [x] 3.2 [after: 3.1] 最近刪除與批次刪除、還原：`getActivities({ deleted: true })` 送 #79 的「最近刪除」端點（同樣條件與分頁，帶 `remainingDays`）；`deleteActivities`、`restoreActivities` 送 #79 的批次端點（不帶版本號，批次還原任一筆不可還原時整批 404）。（依賴 #79）驗證：`api.http.test.ts` 的 `AC-EDIT-06 刪除後最近刪除帶 remainingDays、還原呼叫批次端點`、`AC-EDIT-07 滿 30 天還原丟出 not_found`。
  - 完成（2026-12-16）：最近刪除帶和列表相同的條件、排序與游標並傳回 `nextCursor`；批次刪除、還原送 `POST /activities/batch-delete`、`batch-restore`。另有 AC-EDIT-13、AC-EDIT-14 的測試。
- [x] 3.3 [after: 3.2] `getMaxDistanceM` 送 #79 的最長距離端點並回傳公尺數，沒有紀錄時為 0。（依賴 #79）驗證：`api.http.test.ts` 的 `AC-HIST-14 最長距離取自 GET /activities/max-distance，沒有紀錄時為 0`。
  - 完成（2026-12-16）：送 `GET /activities/max-distance`，以 `maxDistanceResponseSchema` 驗證。

- [x] 3.4 日期分段標題測試改用 #79 的新 AC 編號：`HistoryPage.test.tsx` 的「依開始時間排序時依日期分組」與 `HistoryPage.deleted.test.tsx` 的「最近刪除也依日期分區」目前以 AC-HIST-12 命名，但 dev 的 docs/specs/03-record-view/history.md 沒有 AC-HIST-12；改用 #79 規格 PR 給的 AC 編號，測試內容不變。（依賴 #79 的 docs PR）驗證：`grep -rn "AC-HIST-12" src` 沒有結果、兩個測試檔通過。
  - 完成（2026-12-13）：#89 合併後，兩個測試改名為 AC-HIST-17（AC-HIST-12 改為心情篩選），測試內容不變。

## 4. 切換到 HTTP 版

- [x] 4.1 [after: 2.6, 3.3, 3.4] 測試預設使用範例實作：`src/test/setup.ts` 在每個測試前把 `activityApi` 的每個方法 `vi.spyOn(...).mockImplementation` 為 `sampleActivityApi` 的同名方法，測試後還原；不給 mock 值的既有測試照舊使用範例資料、不發出 `fetch`。驗證：在 setup 加上後、切換前後 `npm run test` 全部通過，且以 `vi.spyOn(globalThis, 'fetch')` 確認元件測試沒有呼叫 `fetch`。
  - 完成（2026-12-17）：`setup.ts` 每個測試前把 `activityApi` 的方法換成範例實作的複本（避免切換前 spy 呼叫到自己）；沒有另外在測試後還原，而是每個測試前重新設定，前一個測試自訂的回應不會留到下一個。暫時在 setup 監看 `fetch` 跑全部測試：元件測試沒有呼叫 `/activities`、`/tags`；有出現的 `/auth/session`、`/me/profile`、`/me/notification-prefs`、`/notifications` 是先前已接後端的功能，不屬本變更。
- [x] 4.2 [after: 4.1] 全部方法完成後才切換 activityApi：`src/features/history/api.ts` 改為 `export const activityApi: ActivityApi = httpActivityApi`，更新檔內「後端完成前使用固定範例資料」的註解；`api.sample.ts` 保留給測試。驗證：`npm run test`、`npm run lint`、`npm run format:check`、`npm run typecheck` 通過；`npm run dev` 連開發用 API 手動確認：新增一筆後重新整理仍在列表、編輯後詳情更新、兩個分頁先後儲存出現「紀錄已被更新，請重新載入」、開啟不存在的紀錄網址顯示「找不到這筆紀錄」。
  - 完成（2026-12-17）：寫成 `activityApi = { ...httpActivityApi }`（複本）：若直接指向 `httpActivityApi`，setup 換掉 `activityApi` 的方法時會連帶換掉 `api.http.test.ts` 要測的物件。手動確認改用 verify 專案（API 與 dev 專案相同且已含本變更需要的端點；未部署、未動資料庫）：新增後重新整理仍在列表、計時轉手動建立後顯示完成畫面、編輯後詳情更新、刪除與從最近刪除還原、關鍵字查詢、先後儲存出現「紀錄已被更新，請重新載入」（409）、不存在的網址顯示「找不到這筆紀錄」，請求都送到 `/api/v1`。
