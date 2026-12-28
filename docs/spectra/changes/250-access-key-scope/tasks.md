## 1. 資料庫與共用型別

- [x] 1.1 migration：`scopes` 欄位、至少一項與只允許三種的檢查、欄位讀取權限；驗證：`supabase/tests/accessKeys.test.ts` 範圍存進資料庫、空陣列與未知範圍被擋
- [x] 1.2 `src/types/api/accessKeys.ts`：`ACCESS_KEY_SCOPES`、請求與回應的 `scopes`；驗證：`tsc` 與路由測試

## 2. 後端

- [x] 2.1 服務：建立時寫入範圍、列表與驗證都帶出範圍
- [x] 2.2 `session.ts`：路徑依範圍分組，範圍外回 `access_key_forbidden`；驗證：`routes/accessKeys.test.ts` 每個範圍範圍內不被擋、其他範圍被擋，範圍外不查資料

## 3. 前端

- [x] 3.1 建立表單的範圍核取方塊、至少一項、列表顯示範圍；驗證：`AccessKeySection.test.tsx`

## 4. 收尾

- [x] 4.1 `tsc`、lint、format:check、build 與完整測試通過
- [x] 4.2 `npm run test:db -- accessKeys` 在 dev 專案通過（需先套用 migration，由使用者套用）
