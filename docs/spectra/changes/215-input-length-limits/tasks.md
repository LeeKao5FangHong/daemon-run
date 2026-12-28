## 1. API 驗證

- [x] 1.1 `common.ts` 新增 `MAX_NICKNAME_LENGTH = 20` 與 `nicknameSchema`（去掉前後空白後不可為空，最多 20 字，以 Unicode 字元計）；註冊（`auth.ts`）與更新個人資料（`account.ts`）的請求改用它；驗證：`auth.test.ts`、`account.test.ts` 斷言 20 字通過、21 字被拒、全空白被拒、20 個 emoji 通過
- [x] 1.2 `activities.ts` 新增 `MAX_NOTE_LENGTH = 500` 與 `noteSchema`（以 Unicode 字元計）；建立 GPS 紀錄、建立手動紀錄、編輯紀錄請求的 `note` 改用它，回應欄位不動；驗證：`activities.test.ts` 斷言 500 字通過、501 字被拒、`null` 與沒帶欄位仍通過

## 2. 前端同步

- [x] 2.1 暱稱欄位（註冊、個人資料）超過 20 字顯示「暱稱最多 20 字」，文字放在 `zh-TW.ts`；驗證：`schemas.test.ts` 斷言個人資料與註冊第一步的規則，21 字出現該訊息、20 字與 20 個 emoji 通過
- [x] 2.2 備註輸入框限制 500 字；驗證：`EditRecordForm.test.tsx` 斷言備註輸入框 `maxlength` 為 500

## 3. 收尾

- [x] 3.1 `npm run lint`、`format:check`、`typecheck`、`build` 與完整測試通過
