## Context

本分支以 PR #99（`feat/78-workout-timer`）為基底。#99 已有：`GpsGatePage`（權限、搜尋、穩定、精度不足、被拒，全為示意）、`ActivitySelectPage`、`LiveRecordPage`（準備、倒數、計時、`useRecordTimer`、`useWakeLock`、`LiveStatsPanel` 顯示「—」、`GpsNotice`、`EndDialogs` 的結束／未滿 10 分鐘／放棄三個對話框、`WorkoutResult` 結算頁）。定位結果以路由 state `{ gps: 'off' | 'stable' }` 傳到計時頁，沒帶代表訊號不穩。上傳 API 由 #81 在 `feat/81-gps-upload-api` 實作（尚未開 PR），請求格式為 `createGpsActivityRequestSchema`（id、type、startedAt、endedAt、endReason、pauses、欄式 track）。

## Goals / Non-Goals

**Goals:**

- 定位來源、軌跡計算、RecordingStore 都與畫面分離，用假來源、記憶體 store 與 `vi.useFakeTimers()` 測試
- 沿用 #99 的元件與流程，只把示意換成真的資料
- GPX 重播做到可給 #87 E2E 使用

**Non-Goals:**

- Playwright E2E（#87）、實機戶外測試的結果
- 上傳 API、區段與訊號中斷的後端判斷（#81）
- 結算頁內容（#31）、路線地圖與版型 C、背景定位
- 紀錄列表改用 HTTP 實作（目前的範例資料不在本張範圍）
- 閒置詢問的通知中心與信箱（FR-NOTI-09，後續）

## Decisions

### 定位來源介面與三個實作

`geo/locationSource.ts` 定義 `GeoFix = { t, lat, lon, altM, hAccM, vAccM, speedMps }`（epoch ms 與公制，沒有值為 null）與 `LocationSource = { watch(onFix, onError): () => void }`，錯誤為 `'denied' | 'unavailable'`。實作：

- `browserLocationSource`：`navigator.geolocation.watchPosition`（`enableHighAccuracy: true`、`maximumAge: 0`）。
- `gpxReplaySource(gpxText, speed)`：用 `DOMParser` 讀 `trkpt`，第一點對到開始時間，之後的 `t` 保持原檔間隔，以真實時間 ÷ speed 的間隔送出；`t` 因此可以比 `Date.now()` 快。GPX 檔放在 `geo/replay/*.gpx`，以 `import.meta.glob(..., { query: '?raw' })` 延遲載入（不打 `fetch`，正式版不會載入）。只有 `import.meta.env.DEV` 或 `VITE_ENABLE_GPS_REPLAY === 'true'` 時，網址 `?replay=<檔名>&speed=<倍數>` 才生效。
- `fakeLocationSource()`：測試用，回傳 `{ source, emit(fix), fail(error) }`。

`getLocationSource(search)` 依上述條件選擇；權限畫面與計時頁共用。

### 軌跡計算用純函式

`liveTrack.ts`：`addFix(track, fix)` 四捨五入（NFR-REC-06）後加入；距離以 haversine 累加，跳過暫停前後兩點（以 `startNewLeg()` 標記）與水平精度差於 50 m 的點；爬升以 3 m 門檻累加正向高度差，從未有高度時為 null；配速 = 移動時間 ÷ 距離。閒置：點的 `speedMps`（沒有時由前後點推算）低於 1.5 km/h 即為閒置，記錄閒置開始的 `t`；回到移動或繼續（resume）時清除。

### 閒置與上限以定位點時間判斷

`checkLimits(track, startedAt, nowT)` 回傳 `'ask' | 'idle_auto' | 'max_duration' | null`，`nowT = max(最後一點的 t, Date.now())`：沒有點進來時也會到 12 小時；重播加速時以 `t` 為準。閒置詢問每段閒置只跳一次。

### RecordingStore 介面

`RecordingMeta = { id, type, startedAt, pauses, pausedAt, status: 'recording' | 'ended', endedAt, endReason }`。介面：`save(meta)`（meta 很小，整筆覆寫）、`appendChunk(id, seq, points)`（只新增）、`load(id)`、`list()`、`remove(id)`。`indexedDbRecordingStore`（資料庫 `daemon-run-recording`，store `recordings` 與 `chunks`，key `[id, seq]`）與 `memoryRecordingStore`。目前使用的實作由 `recordingStore.ts` export，測試以 `vi.spyOn` 或注入記憶體版替換。

### useGeoTracker 與 useRecordingDraft

- `useGeoTracker({ source, isPaused, onFix })`：訂閱定位來源，暫停時丟掉送來的點，回傳 `{ error, lastFixAt }`。
- `useRecordingDraft`：開始（產生 id、persist、save meta）、每 30 秒與暫停／切到背景／結束時 `appendChunk`、結束（meta 標 ended）、放棄（remove）、上傳（成功 remove）。
- `usePendingUploads`：App 啟動時列出 ended 的紀錄並逐筆重送，回傳尚未上傳筆數；status 為 recording 的紀錄回傳給 AppLayout，導向計時頁恢復。

### 上傳介面

`features/record/api.ts` 定義 `RecordingApi = { uploadGpsActivity(input: GpsUploadRequest): Promise<CreatedActivityResponse> }`，`api.http.ts` 以 `apiClient.post('/activities/gps')` 實作。`GpsUploadRequest` 暫時在 `types.ts` 依 #81 分支的 `createGpsActivityRequestSchema` 定義，`EndReason` 補 `max_duration`；#81 合併後改用共用 schema（`TODO(#81)`）。

### 沿用 #99 的元件

`GpsNotice` 擔任元件表的 GpsSignalBanner、`EndDialogs` 的 giveUp 擔任 DiscardConfirmDialog、`GpsGatePage` 的 denied 畫面擔任 LocationPermissionGuide，不改名以免和 #99 衝突。新增 `IdlePrompt`、`PendingUploadBanner`。`LiveStatsPanel` 改為接收數值。

### 上傳成功與未滿 10 分鐘的自動結束

上傳成功顯示 #99 的 `WorkoutResult`，距離用前端累計值、熱量用回應的 `kcal`。閒置自動結束後扣掉閒置與暫停未滿 10 分鐘時，不上傳、直接刪除並提示「紀錄未滿 10 分鐘，已捨棄」（伺服器也會拒絕）。

## Implementation Contract

- Behavior：GPS 模式（定位穩定或精度不足仍開始）開始後每秒更新時間、距離、配速或速度、爬升；暫停不收點；30 秒無點或精度差顯示訊號中斷；閒置 30 分鐘詢問、60 分鐘與 12 小時自動結束並上傳；按結束上傳一次，成功顯示結算頁並刪除暫存；失敗保留並可重試，App 啟動自動重送並提示筆數；放棄只刪暫存；重新開啟 App 自動回到計時頁恢復。只計時模式維持 #99 的行為。
- Interface：`GeoFix`、`LocationSource`、`getLocationSource(search)`、`gpxReplaySource(text, speed)`、`fakeLocationSource()`；`LiveTrack`、`addFix`、`startNewLeg`、`checkLimits`、`toUploadTrack`；`RecordingStore`、`RecordingMeta`；`useGeoTracker`、`useRecordingDraft`、`usePendingUploads`；`RecordingApi.uploadGpsActivity`、`GpsUploadRequest`。
- Failure modes：定位被拒 → 權限說明與「只計時」「改用手動輸入」；定位錯誤 unavailable → 視同訊號中斷、持續計時；IndexedDB 不能用 → 改用記憶體 store 並照常紀錄（重新整理會遺失，不擋紀錄）；上傳失敗 → 保留並顯示「上傳失敗，紀錄已保留」與重試；伺服器回 `duration_too_short` → 刪除並提示未滿 10 分鐘。
- Acceptance：`liveTrack.test.ts`、`gpxReplaySource.test.ts`、`memoryRecordingStore.test.ts`、`useRecordingDraft.test.tsx`、`LiveRecordPage.gps.test.tsx`、`GpsGatePage.test.tsx`、`PendingUploadBanner.test.tsx` 的 AC 測試；`npm run lint`、`npm run format:check`、`npm run typecheck`、`npm test` 通過；360 px 截圖。
- Scope：只動 `src/features/record/`、`src/app/AppLayout.tsx`、`src/locales/zh-TW.ts`、`.env.example`；不動 `docs/specs/`、`src/types/api/`、後端。

## Risks / Trade-offs

- #81 的請求格式可能在 PR 審查時改變：型別集中在 `types.ts` 一處，改動範圍小。
- IndexedDB 在 Vitest 不測（不加 fake-indexeddb），由 #87 E2E 與實機驗證；介面以記憶體版測試。
- 前端距離與後端計算可能不同（後端會標 signal_lost、over_speed），結算頁以前端距離顯示是暫時的，#31 再以 API 結果為準。
- 背景分頁的 `watchPosition` 會停，iOS 螢幕關閉就收不到定位，屬已知限制（規格已說明由後端標 signal_lost）。
