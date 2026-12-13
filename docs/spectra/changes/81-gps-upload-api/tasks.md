## 1. 型別與資料庫

- [ ] 1.1 擴充型別讓暫停與結束原因可以儲存（設計「暫停與結束原因的儲存」）：`src/types/enums.ts` 的 `endReasonSchema` 加上 `max_duration`；`src/types/api/activities.ts` 新增 `MAX_RECORDING_SEC`、`MAX_TRACK_POINTS` 與 `createGpsActivityRequestSchema`（設計「上傳端點與請求格式」「12 小時上限用常數，不新增 ParamSet 版本」）；`ActivityWrite` 新增 `endReason`、`pauses`，`DayActivity` 新增 `pauses`，`getActivity` 讀出兩欄，手動與 GPX 新增時帶 `null` 與 `[]`，`saveNewActivity`、`saveActivityChange` 把 `pauses` 帶進重算。完成條件：`npm run typecheck` 通過，既有 `npm run test` 全數通過。
- [ ] 1.2 [after: 1.1] 新增 migration：`activities.pauses` 欄位（jsonb 陣列，預設空陣列）、`end_reason` 接受 `max_duration`、`save_activity_results` 新增時寫入 `end_reason` 與 `pauses`、`get_compute_context` 每筆紀錄回傳 `pauses`；`src/types/enums.test.ts` 比對 migration check 值仍通過。完成條件：`npx supabase db push --remote --include-all --yes` 推到驗證用專案成功，既有 `npm run test:db -- --mode verify` 通過。

## 2. 驗證、四捨五入與摘要

- [ ] 2.1 新增測試用假軌跡 `supabase/tests/helpers/buildTrack.ts`：依各段速度、暫停、無定位點、精度產生固定的欄式軌跡與暫停時段（設計「測試」）。完成條件：同一組參數產生的軌跡 `toEqual`。
- [ ] 2.2 [after: 1.1, 2.1] 實作 `validateGpsUpload`，讓 invalid GPS uploads are rejected without creating a record：12 小時、暫停重疊與超出範圍、`idle_auto` 結束時間晚於最後一點回傳 `invalid_request`，扣掉暫停未滿 10 分鐘回傳 `duration_too_short`（設計「驗證規則與錯誤代碼」「最短時長以扣掉暫停後的時間判斷」）。完成條件：`supabase/functions/_shared/gpsUpload.test.ts` 的 AC-REC-20、AC-REC-23、AC-REC-25（剛好 12 小時通過、超過 1 毫秒拒絕）、FR-REC-04（8 分鐘；15 分鐘含 6 分鐘暫停）測試通過；請求 schema 拒絕欄長不一與時間遞減的軌跡。
- [ ] 2.3 [after: 2.1] 實作 `roundGpsTrack`（NFR-REC-06，設計「軌跡在後端再四捨五入一次」）。完成條件：`gpsUpload.test.ts` 的 NFR-REC-06 測試照 spec 範例表五個欄位通過，null 保持 null。
- [ ] 2.4 [after: 2.2] 實作 `summarizeGpsTrack`（設計「紀錄欄位由計算區段推得」）。完成條件：`gpsUpload.test.ts` 的 AC-REC-19 測試（40 分鐘健走、兩次各 5 分鐘暫停、暫停中走 200 公尺：`elapsedSec` 2400、`movingSec` 1800、距離不含 200 公尺）、AC-REC-21（2 分鐘中斷不計距離）、AC-REC-08（`idle_auto` 結束後的點不計入）通過，且同一輸入兩次結果相同（NFR-COM-12）。

## 3. 端點

- [ ] 3.1 [after: 1.2, 2.3, 2.4] 實作 `uploadGpsActivity` 與 `POST /api/v1/activities/gps`，讓 GPS recordings are uploaded once when they end，並讓 re-uploading the same GPS recording id returns the existing record（設計「重送同一個 id 回傳已建立的紀錄」「時間重疊不檢查」）；OpenAPI 列出 `invalid_request`、`duration_too_short`、`not_found`、`profile_required`、`unauthorized`。完成條件：`supabase/tests/gpsUpload.test.ts` 的 AC-REC-18、AC-REC-19、AC-REC-21、AC-REC-22、AC-REC-08、AC-REC-25、AC-REC-24、NFR-COM-02、AC-REC-20、AC-REC-23、FR-REC-04 測試在 `npm run test:db -- --mode verify` 通過；`supabase/functions/api/openapi.test.ts` 仍通過。
- [ ] 3.2 [after: 3.1] 量測效能（NFR-REC-01）。完成條件：`gpsUpload.test.ts` 的 NFR-REC-01 測試（1 小時、每秒一點，3,600 點）回應在 3 秒內，實測值寫進 PR 說明。

## 4. 重算沿用暫停

- [ ] 4.1 [after: 1.1] 讓 recomputation keeps the stored pauses：`recomputeDay` 把 `DayActivity.pauses` 傳給計算，取代空陣列。完成條件：`recompute.test.ts` 新增測試確認傳入計算的 `pauses` 等於紀錄的暫停；`gpsUpload.test.ts`（test:db）的 AC-REC-19 重算測試（把暫停過的健走改成跑步，新快照沒有區段與暫停重疊）通過。

## 5. 收尾檢查

- [ ] 5.1 [after: 3.2, 4.1] NFR-COM 檢查項：NFR-COM-02（別人的 id 回 not_found）由 3.1 的測試涵蓋；NFR-COM-12（重算可重現）由 2.4、4.1 涵蓋；時區與單位——請求與儲存一律 epoch 毫秒、公尺、m/s，`localDate` 依個人資料時區；本 change 沒有前端畫面，無障礙、載入與錯誤提示不適用，在 PR 說明註明。完成條件：`npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test` 通過，PR 說明列出上述檢查結果。
