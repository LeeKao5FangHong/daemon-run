## Why

#80 決定手機 GPS 即時紀錄列入 MVP、結束時一次上傳。PR #99（#78）已完成選擇運動、計時、定位權限與結束／放棄等畫面，但定位、即時數據、暫存與上傳都只是示意，訊號不穩路徑結束時甚至不保存計時結果。本張把這些畫面接上真的定位來源、手機暫存與 #81 的上傳 API，完成「開始 → 紀錄 → 結束 → 上傳」。

涵蓋規格（`docs/specs/02-activity/recording.md`、`docs/specs/02-activity/README.md`、`docs/specs/shared/import-mapping.md`）：

- FR-REC-07..12、16、17、19..23
- NFR-REC-04、06
- AC-REC-07、08、09、15、16、17、18、19、24、25、26、27（AC-REC-18、19、24 只含前端送出的部分）
- NFR-COM-03、05、06、07、08、11

## What Changes

- 定位來源抽成介面：瀏覽器 `watchPosition`、GPX 重播（開發與 Demo 環境以網址參數開啟、可加速）、測試用假來源
- 紀錄中即時數據：距離、配速或速度、爬升（沒有高度時「—」），不顯示熱量；暫停期間不記錄定位點，暫停前後兩點不計距離
- 定位點依 NFR-REC-06 四捨五入；閒置與 12 小時上限以定位點時間 `t` 判斷
- 閒置 30 分鐘以 IdlePrompt 詢問，60 分鐘自動結束（`idle_auto`，結束時間為閒置開始）；12 小時自動結束（`max_duration`）
- 訊號中斷提示：30 秒沒有定位點或水平精度差於 50 公尺時顯示，持續計時
- 手機暫存 RecordingStore：IndexedDB（不加套件）與記憶體版；每 30 秒新增一段；開始時 `crypto.randomUUID()` 產生 id、呼叫 `navigator.storage.persist()`；分頁關閉後重新開啟可恢復
- 結束時一次上傳 `POST /api/v1/activities/gps`；成功才刪除暫存；失敗保留，App 啟動時自動重送並提示「有 N 筆紀錄尚未上傳」
- 放棄只刪手機暫存，不呼叫後端；未滿 10 分鐘按結束提示「繼續紀錄」或「捨棄」（沿用 #99 對話框）
- 定位權限畫面接上真的權限請求；被拒時提供「只計時」與「改用手動輸入」（修正 #99 的按鈕）

## Non-Goals

（見 design.md 的 Goals / Non-Goals）

## Capabilities

### New Capabilities

- `gps-live-recording`: GPS 即時紀錄的定位追蹤、即時數據、閒置與上限、手機暫存、上傳與重送

### Modified Capabilities

（無）

## Impact

- Affected code: src/features/record/（定位來源、軌跡計算、RecordingStore、hooks、LiveRecordPage、GpsGatePage、新元件、api.ts、api.http.ts、types.ts）、src/app/AppLayout.tsx、src/locales/zh-TW.ts、.env.example
- 依賴：PR #99（#78，本分支基底，含 #85）、#81（`POST /activities/gps`，分支 `feat/81-gps-upload-api` 尚未開 PR）
- 跨模組影響：運動紀錄（新增上傳）；紀錄查閱（上傳後的紀錄出現在列表，但列表目前仍用範例資料，見 Open questions）；會員、紀錄編修、通知、徽章：無

## Open Questions

- #81 尚未開 PR：前端依 #81 分支的 `createGpsActivityRequestSchema` 與規格定義型別，#81 合併後改用共用 schema
- 紀錄列表（`activityApi`）目前仍是範例資料，上傳成功的紀錄要等列表改用 HTTP 實作後才看得到
- `docs/conventions/design-system.md` 註明「手機 GPS 即時紀錄列為後續，本節（版型 B／C）在該功能排入前不實作」，與 #80 決定不一致；本張沿用 #99 的數據列，不做地圖版型 C
