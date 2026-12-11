## Context

`ActivityApi`（src/features/history/api.ts）目前由 api.sample.ts 實作，資料只存在記憶體。編輯表單是 src/features/record 的 RecordFormCard，建立與編輯共用。

## Goals / Non-Goals

**Goals:**

- 用範例資料完成 #36 的畫面操作與資料介面

**Non-Goals:**

- 後端串接、api.http.ts
- 趨勢、月曆、個人紀錄、徽章的同步（畫面尚未存在；AC-EDIT-04、05 的這些部分留給串接與各功能）
- NFR-EDIT-01、03、04（伺服器端的效能、交易與永久刪除；排程屬 #39）
- 裁切、合併、拆分、批次隱藏（後續）
- 徽章收回（待討論）、套用 #25 設計稿

## Decisions

### 沿用 ActivityApi 擴充

詳情型別加上 `version`、`edits`（editedAt 與 changes 的 field、before、after，新到舊），`NewActivity` 加上 `ascentM`。新增 `setHidden(id, hidden, version)`、`getDeletedActivities()`、`restoreActivity(id)`、`deleteTag(id)`；`updateActivity` 多收 `version`。不另開 edit 的 API，避免兩份範例資料。

### 最近刪除沿用運動紀錄列表

最近刪除與運動紀錄列表是同一個版面，所以不另做頁面：`HistoryPage` 加 `isDeletedView`，資料介面的 `getActivities` 加 `deleted` 參數（搜尋、篩選、排序、分批照舊），回傳每筆的 `remainingDays`；選取後的動作改為 `restoreActivities`。入口只放在側邊選單（AppShell 的 `extraMenuItems`）。理由：使用者要求樣式與按鈕相同，只有文字和動作不同。串接後端時，`/activities/deleted` 目前沒有篩選與排序參數，需要後端補上或由 api.http.ts 在前端處理。

### 預設標題

在 src/lib 新增函式：依開始時間的台灣時間，07:00–15:30 白天、15:30–19:00 黃昏、其餘夜晚（含下限、不含上限）。PR #70 有同名的 `defaultActivityTitle`，合併後改用共用版本。只用在編輯，建立紀錄不變。

### 手機版列表頁首的通知與選單

按鈕沿用 #74 後 AppShell 的 NotificationLink 與選單抽屜，不在 history 模組另做一份；只有列表頁 `/history` 在手機版顯示，放在「運動紀錄查詢」標題列右邊。理由：design-system.md 的手機頁首包含鈴鐺與選單。

## Implementation Contract

- 版本：每次成功的編輯、隱藏、取消隱藏、刪除、還原讓 version 加 1；傳入版本不符時丟 `ApiError(409, 'conflict')`，資料不變，畫面顯示「紀錄已被更新，請重新載入」
- 編修紀錄：上述每個操作寫入一筆；隱藏記欄位 `hidden`，刪除與還原記 `deletedAt`；沒有任何欄位改變的儲存不寫
- 重算：只有類型、時間、距離、爬升改變才重算熱量；隱藏中的紀錄先不重算，取消隱藏時再算
- 唯讀：非手動紀錄改時間、距離、爬升時丟 `ApiError(422, 'field_read_only')`
- 最近刪除：只列刪除未滿 30 天者，剩餘天數無條件進位；滿 30 天的還原丟 `ApiError(404, 'not_found')`
- 驗證：Vitest + Testing Library，測試名稱帶 AC 編號

## Risks / Trade-offs

- [範例資料只在單一分頁的記憶體] → AC-EDIT-08 用過期版本號測試，真正的兩分頁情境待串接後端
- [重新整理後資料復原] → 與 #33、#34 相同，接受
