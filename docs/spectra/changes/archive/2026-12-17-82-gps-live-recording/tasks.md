## 1. 定位與軌跡

- [x] 1.1 Location source and track points：定位來源介面與三個實作（browser、GPX 重播、fake），重播依網址參數與環境開關、可加速且第一點對到開始時間；以 `gpxReplaySource.test.ts` 驗證解析、加速與 `t` 間隔
- [x] 1.2 軌跡計算用純函式：`liveTrack.ts` 的四捨五入（NFR-REC-06 範例表）、距離跳過暫停前後與精度差的點（AC-REC-19）、爬升沒有高度時為 null（AC-REC-15）、配速；以 `liveTrack.test.ts` 驗證
- [x] 1.3 Idle prompt and automatic end：閒置與上限以定位點時間判斷，`checkLimits` 在 30 分鐘回 ask、60 分鐘回 idle_auto 並給出閒置開始時間、12 小時回 max_duration；以 `liveTrack.test.ts` 的 AC-REC-16、AC-REC-08、AC-REC-25 驗證 [after: 1.2]

## 2. 暫存與上傳

- [x] 2.1 Recording store on the device：RecordingStore 介面、IndexedDB 與記憶體實作，`appendChunk` 只新增；以 `memoryRecordingStore.test.ts` 驗證存取與刪除
- [x] 2.2 上傳介面：`RecordingApi.uploadGpsActivity` 以 `apiClient` 呼叫 `POST /activities/gps`，請求型別用 #81 的 `CreateGpsActivityRequest`；以 `api.http.test.ts` 驗證路徑與請求內容
- [x] 2.3 useGeoTracker 與 useRecordingDraft：開始產生 id、persist、每 30 秒新增一段、放棄刪除、上傳成功才刪除、失敗保留；以 `useRecordingDraft.test.tsx` 的 AC-REC-07、AC-REC-24、AC-REC-27 驗證 [after: 2.1, 2.2]
- [x] 2.4 Upload once at the end and retry：`usePendingUploads` 與 PendingUploadBanner 在 App 啟動時重送並提示「有 N 筆紀錄尚未上傳」，紀錄中的紀錄導回計時頁；以 `RecordingRecovery.test.tsx` 的 AC-REC-26 驗證 [after: 2.3]

## 3. 畫面

- [x] 3.1 Live stats without calories：沿用 #99 的元件，LiveRecordPage 在 GPS 模式接上 useGeoTracker、useRecordingDraft，LiveStatsPanel 顯示距離、配速或速度、爬升，不顯示熱量；以 `LiveRecordPage.gps.test.tsx` 的 AC-REC-15、AC-REC-19、AC-REC-18 驗證 [after: 1.3, 2.3]
- [x] 3.2 Signal lost notice：30 秒沒有定位點或精度差於 50 m 時 GpsNotice 顯示訊號中斷並持續計時；以 `LiveRecordPage.test.tsx`（30 秒沒有定位點）與 `LiveRecordPage.gps.test.tsx`（精度差、暫停中、定位錯誤）的 FR-REC-11 測試驗證 [after: 3.1]
- [x] 3.3 IdlePrompt 與自動結束接到畫面：閒置 30 分鐘跳出 IdlePrompt、60 分鐘與 12 小時自動結束並上傳，上傳成功與未滿 10 分鐘的自動結束依「上傳成功與未滿 10 分鐘的自動結束」處理；以 `LiveRecordPage.gps.test.tsx` 的 AC-REC-16、AC-REC-08、AC-REC-25 驗證 [after: 3.1]
- [x] 3.4 Give up, short recordings and denied permission：放棄只刪暫存（AC-REC-07）、未滿 10 分鐘捨棄（AC-REC-17）、GpsGatePage 接上真的權限請求，被拒時顯示「只計時」「改用手動輸入」（AC-REC-09）；以 `LiveRecordPage.gps.test.tsx` 與 `GpsGatePage.test.tsx` 驗證 [after: 3.1]

## 4. 檢查

- [x] 4.1 無障礙與版面（NFR-COM-05、06、07、08、11）：對話框焦點、狀態有文字、提示文字在 `src/locales/zh-TW.ts`；用內建瀏覽器以 GPX 重播在 360 px 確認並截圖 [after: 3.2, 3.3, 3.4, 2.4]
- [x] 4.2 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm test` 全部通過 [after: 4.1]
