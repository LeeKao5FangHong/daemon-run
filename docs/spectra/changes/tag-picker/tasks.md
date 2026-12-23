## 1. 共用標籤列表

- [x] 1.1 實作「共用 TagList 元件」：顯示標籤膠囊（#名稱加 X），往右排、排滿換行；點膠囊呼叫 `onPick`，點 X 開確認框，實作 Deleting a tag from a tag list removes it system-wide（FR-EDIT-12），失敗時框內顯示 `deleteTagError`、成功後呼叫 `onDeleted`。驗證：`TagList.test.tsx` 涵蓋確認刪除、取消保留、刪除失敗三種情況（AC-EDIT-10）。
- [x] 1.2 補 `src/locales/zh-TW.ts` 文案：紀錄內移除確認框標題與說明、挑選畫面與下拉列表的標題與提示。驗證：`npm run typecheck` 通過，且文案只存在於 locale 檔。

## 2. 搜尋畫面

- [x] 2.1 `SearchOverlay` 實作 Search screen lists all tags：一打開就用 `TagList` 顯示全部標籤，輸入文字時過濾，點標籤以 `#名稱` 搜尋；標籤區標題維持「偵測到標籤」。驗證：改寫 `HistoryPage.test.tsx` 的搜尋標籤測試（未輸入就顯示全部、輸入「河濱」只剩兩個、點標籤送出 `#名稱` 搜尋）。 [after: 1.1]
- [x] 2.2 在搜尋畫面刪除標籤後，標籤列表與紀錄列表重新載入。驗證：`HistoryPage.test.tsx` 確認刪除後列表不再出現該標籤。 [after: 2.1]

## 3. 建立與編輯紀錄的標籤欄

- [x] 3.1 實作 Selected tags are shown as removable chips 與「紀錄內移除與全系統刪除用不同確認框」：標籤欄顯示「#內容 X」，按 X 開確認框，確認後只從這筆紀錄的已選標籤移除，標籤仍在列表中。驗證：`EditRecordForm.test.tsx` 新增案例（移除後儲存送出的 `tagNames` 不含該標籤，標籤 API 沒有被呼叫刪除）與取消保留案例。
- [x] 3.2 實作 New tags are created by typing 與「標籤輸入規則沿用」：輸入名稱後按 Enter、逗號、頓號或空格加入成膠囊，忽略開頭 `#`、重複只留一個，儲存時送 `tagNames`。驗證：改寫 `CreateRecordPage.test.tsx` 的「標籤可用逗號、頓號、空格或 # 分隔，重複的只算一個」測試，並新增 Enter 加入的案例。 [after: 3.1]
- [x] 3.3 實作「全系統刪除後同步表單」：從標籤列表全系統刪除後，表單已選標籤同步移除同名標籤。驗證：`EditRecordForm.test.tsx` 的 AC-EDIT-10 案例改為從列表刪除，並確認儲存時不再送出該標籤。 [after: 3.1]

## 4. 手機挑選畫面與電腦下拉列表

- [x] 4.1 實作「以 md 斷點切換手機與電腦行為」：沿用既有 `useMediaQuery`，用 `(max-width: 767px)` 判斷手機（不支援 `matchMedia` 的測試環境視為電腦）。驗證：`EditRecordForm.test.tsx` 以 stub 的 `matchMedia` 切到手機寬度時開挑選畫面、預設時展開下拉列表。
- [x] 4.2 實作 Tag input opens a picker by screen size 的手機部分：寬度小於 md 時點標籤輸入框開全螢幕 `TagPickerSheet`（版型比照 Penpot `56_Search_Typing`，含返回鈕、搜尋列、全部標籤），點標籤加入後返回表單。驗證：`TagPickerSheet.test.tsx` 與 `CreateRecordPage.test.tsx` 新增手機寬度案例。 [after: 1.1, 3.1, 4.1]
- [x] 4.3 實作 Tag input opens a picker by screen size 的電腦部分：寬度大於等於 md 時聚焦輸入框，下方展開 `TagDropdown`（用 `TagList`），點標籤加入，表單不離開。驗證：`TagDropdown.test.tsx` 與 `EditRecordForm.test.tsx` 新增電腦寬度案例。 [after: 1.1, 3.1, 4.1]
- [x] 4.4 移除 `TagManager` 與表單下方的「我的標籤」刪除列。驗證：`rg TagManager src` 無結果，`npm run typecheck` 與 `npm test` 通過。 [after: 4.2, 4.3]

## 5. 驗證

- [x] 5.1 跑 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm test` 全部通過。 [after: 2.2, 3.2, 3.3, 4.4]
- [x] 5.2 在瀏覽器以手機與電腦寬度實際操作：搜尋畫面標籤、建立與編輯表單的挑選、兩種刪除確認，並與 Penpot 56 畫面對照。驗證：截圖存檔並逐項確認，結果回報給使用者。 [after: 5.1]

## 6. 建立不存在的標籤

- [x] 6.1 實作 Typing a tag that does not exist offers a create button：`ActivityApi.createTag` 與 `useCreateTag`、共用的建立按鈕（顯示「#名稱」與「新增標籤」）；搜尋畫面輸入 `#` 時只列標籤並隱藏關鍵字搜尋，手機挑選畫面與電腦下拉列表輸入不存在的名稱時出現「#名稱」與「新增標籤」按鈕，按下建立並加到這筆紀錄。驗證：`HistoryPage.test.tsx` 與 `EditRecordForm.test.tsx` 各新增一個建立標籤的案例。 [after: 4.4]

## 7. 最近標籤與輸入欄位

- [x] 7.1 實作 Tag lists are ordered by recent use：後端 `listTags` 依最近使用排序（已刪除的紀錄不算、沒用過的排後面），並實作「最近標籤由後端排序」。驗證：`supabase/functions/api/services/tags.test.ts` 的排序案例通過。 [after: 6.1]
- [x] 7.2 搜尋畫面與手機挑選畫面的分區名稱改為「最近標籤」；已選標籤放進輸入欄位裡，點欄位任何位置都能輸入（手機開挑選畫面）。驗證：`EditRecordForm.test.tsx` 既有標籤案例通過，並在瀏覽器以手機與電腦寬度看過。 [after: 7.1]
- [x] 7.3 實作 Tag lists are split into sections by what was typed：共用的分區元件在三處顯示「最近標籤」「相關標籤」「未查詢到此標籤」；刪除標籤確認框內文改為「所有紀錄都會移除這個標籤，且無法復原。」（逗號後換行）。驗證：`EditRecordForm.test.tsx` 的分區標題案例通過，瀏覽器實際看過。 [after: 7.2]
