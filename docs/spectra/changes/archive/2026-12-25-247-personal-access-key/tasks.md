## 1. 資料庫

- [x] 1.1 migration `create_access_keys`：資料表、雜湊唯一索引、RLS（本人只能讀、刪）、欄位權限不含 `key_hash`；驗證：`supabase/tests/accessKeys.test.ts` 斷言別人看不到、讀不到雜湊、不能自行新增

## 2. 後端

- [x] 2.1 `src/types/api/accessKeys.ts` 與錯誤代碼 `access_key_forbidden`、`access_key_limit_reached`；驗證：`errors.test.ts` 兩邊代碼一致
- [x] 2.2 `services/accessKeys.ts`：產生金鑰、雜湊、建立（含上限）、列表、撤銷、驗證與代為取得資料庫身分；驗證：`routes/accessKeys.test.ts` 斷言只存雜湊、回應不含雜湊
- [x] 2.3 `session.ts`：Bearer `drk_` 走金鑰驗證，只允許 GET／HEAD，`requireUserSession` 擋金鑰管理；驗證：寫入四種方法被拒、金鑰管理被拒（含 GET）、過期、撤銷後、格式錯誤都回預期狀態碼
- [x] 2.3a 路徑白名單：只開放紀錄、趨勢、標籤的 GET；個人資料、通知、好友、荷包蛋與角色、徽章、已刪除紀錄一律拒絕；驗證：`routes/accessKeys.test.ts` 逐一斷言被拒與放行的路徑，`activities.test.ts` 斷言紀錄回應不含座標欄位
- [x] 2.3b 速率限制：每把金鑰每分鐘 60 次；驗證：`routes/accessKeys.test.ts` 第 61 次回 429、另一把不受影響、視窗滑過後恢復
- [x] 2.3c 建立金鑰的安全通知（信與 App 內）；驗證：`accountSecurityEmail.test.ts` 內容、`routes/accessKeys.test.ts` 建立後發通知且不含金鑰、失敗時不發
- [x] 2.3d 建立金鑰前重新確認密碼（沿用 `verifyPassword` 與 `ConfirmPasswordDialog`）；驗證：`routes/accessKeys.test.ts` 密碼錯誤回 401 且不建立、不發通知，沒帶密碼回 400；`AccessKeySection.test.tsx` 先輸入密碼才送出、密碼錯誤標在欄位上
- [x] 2.4 `routes/accessKeys.ts` 註冊進 app，OpenAPI 文件加入端點與說明；驗證：`openapi.test.ts` 路由清單
- [x] 2.5 明文不進日誌；驗證：攔截 console 輸出，建立與各種呼叫後不含金鑰

## 3. 前端

- [x] 3.1 `accessKeysApi.ts`／`accessKeysApi.http.ts`、`useAccessKeys`；驗證：`accessKeysApi.http.test.ts`
- [x] 3.2 帳號設定新增 `AccessKeySection`：建立、列表、撤銷確認、明文只顯示一次；驗證：`AccessKeySection.test.tsx`（空狀態、名稱必填、預設 90 天、明文關閉後消失、上限提示、撤銷需確認）
- [x] 3.3 NFR-COM 檢查：錯誤與載入狀態有提示、日期依使用者時區顯示、按鈕有可讀名稱

## 4. 收尾

- [x] 4.1 `npm run lint`、`format:check`、`typecheck`、`build` 與完整測試通過
- [x] 4.2 `npm run test:db -- accessKeys` 在 dev 專案通過（5 項，含金鑰換身分只看得到本人資料）；auth、accountSecurity、rls 也通過

## 不屬於本 change 的後續

- `mcp/README.md` 的「取得 access token」改成個人存取金鑰：#221 尚未合併，待合併後另外處理（改動內容在 side-session 筆記 `mcp-readme-patch-for-221.md`）
- 後續 issue：#249（沒有密碼帳號的重新驗證）、#250（金鑰範圍）、#251（呼叫紀錄）、#252（撤銷與到期通知）
