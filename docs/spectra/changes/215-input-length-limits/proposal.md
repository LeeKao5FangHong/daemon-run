## Why

資安檢查（issue #215）發現備註（`note`）與暱稱（`nickname`）在 API 驗證只要求是字串，沒有長度上限，資料庫也沒有限制。登入的人可以送很長的內容塞滿資料庫、拖慢列表。標題（120 字）與標籤名稱（20 字）已經有上限，這兩個欄位補齊。

## What Changes

- API 驗證加上字數上限（以 Unicode 字元計，與標題相同的算法）：
  - 備註：最多 500 字（暫定，規格沒寫）
  - 暱稱：去掉前後空白後不可為空，最多 20 字（暫定，規格沒寫）
- 套用範圍：建立 GPS 紀錄、建立手動紀錄、編輯紀錄的備註；註冊、更新個人資料的暱稱
- 前端同步：暱稱欄位超過上限顯示「暱稱最多 20 字」，備註輸入框限制 500 字，使用者在送出前就知道
- 補測試：超過上限被拒絕、剛好等於上限可以通過、emoji 等多位元組字元以一個字計算

## Non-Goals

- 不加資料庫的長度限制（CHECK 約束）：資料庫裡可能已有超過上限的舊資料，加約束會讓遷移失敗，且會影響已部署的資料庫；API 層擋住新資料即可
- 不處理已存在的過長資料：沒有看到這類資料，若有，下次編輯時會被要求縮短
- 不改規格文件：上限屬暫定值，等確認後再用另一個文件 PR 補進規格

## Impact

- 影響檔案：`src/types/api/common.ts`、`src/types/api/activities.ts`、`src/types/api/account.ts`、`src/types/api/auth.ts`、`src/features/user/schemas.ts`、`src/features/record/components/RecordFormCard.tsx`、`src/locales/zh-TW.ts`，以及對應測試
- 風險：已有暱稱超過 20 字的使用者，在設定頁改其他欄位儲存時會被要求先縮短暱稱
- Affected specs: none
