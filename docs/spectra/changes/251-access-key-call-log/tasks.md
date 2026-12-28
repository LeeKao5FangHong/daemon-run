## 1. 資料庫與共用型別

- [x] 1.1 migration：`access_key_logs`、RLS 只讀本人、`record_access_key_call`（寫入並只留 100 筆，只開給 service role）；驗證：`supabase/tests/accessKeys.test.ts` 100 筆上限、別人看不到、不能自行寫入或呼叫函式、撤銷時一併刪除
- [x] 1.2 `src/types/api/accessKeys.ts`：`accessKeyLogSchema`、回應與 `MAX_ACCESS_KEY_LOGS`

## 2. 後端

- [x] 2.1 `services/accessKeyLogs.ts`：`maskIp`、`recordAccessKeyCall`（不等待、失敗只記訊息）、`listAccessKeyLogs`；驗證：`routes/accessKeys.test.ts` 的 `maskIp` 與讀取情境
- [x] 2.2 `session.ts`：成功、403、429、401 各記一筆，找不到的金鑰不記；驗證：`routes/accessKeys.test.ts` 各狀態碼、不含查詢參數與內容與金鑰、寫入失敗不影響請求
- [x] 2.3 `GET /me/access-keys/{id}/logs` 並加進 OpenAPI；驗證：`openapi.test.ts`、他人金鑰 404、金鑰本身 403、id 格式錯誤 400

## 3. 前端

- [x] 3.1 `accessKeysApi.listLogs`、`useAccessKeyLogs`、設定頁展開顯示；驗證：`accessKeysApi.http.test.ts`、`AccessKeySection.test.tsx`（預設收合、展開才讀、空狀態、錯誤）

## 4. 收尾

- [x] 4.1 `tsc`、lint、format:check、build 與完整測試通過
- [x] 4.2 `npm run test:db -- accessKeys` 在 dev 專案通過（需先套用 `20261225020000` 與 `20261225030000` 兩個 migration，由使用者套用）
