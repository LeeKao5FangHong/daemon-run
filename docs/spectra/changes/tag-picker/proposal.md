## Why

標籤目前只是「建立與編輯紀錄」裡的一個純文字輸入框，用頓號分隔；搜尋畫面也只在輸入文字後才列出符合的標籤，看不到自己有哪些標籤、也無法在那裡管理。使用者希望標籤像 Penpot「56_Search_Typing」那樣可以直接挑選，並且刪除範圍清楚：從紀錄移除，或從整個系統刪除。

## What Changes

- 搜尋畫面（`SearchOverlay`）一打開就列出使用者**全部**標籤，往右排、排滿換行往下堆疊；每個標籤右方有 X，按下跳出確認框，確認後從**整個系統**刪除該標籤（沿用 FR-EDIT-12：紀錄保留、只移除標籤）。
- 建立與編輯紀錄的標籤欄改成「已選標籤」加輸入框：
  - 已選標籤顯示成「#內容 X」；按 X 跳出確認框，確認後**只從這筆紀錄**移除，標籤本身仍保留在系統中。
  - 手機版點進輸入框，開啟與 Penpot 56 相同樣式的標籤選擇畫面；電腦版在輸入框下方展開標籤列表。
  - 選擇畫面與下拉列表中的標籤同樣有 X，可全系統刪除（同第一點的確認框）。
  - 輸入沒有出現過的名稱可新增為新標籤。
- 標籤列表（搜尋畫面、挑選畫面、下拉列表）依最近使用排序，分區名稱為「最近標籤」。
- 輸入還不存在的標籤時，顯示虛線的「#內容」，裡面有「新增標籤」按鈕；搜尋畫面輸入 `#` 時只找標籤。
- 移除建立與編輯表單底下原本的「我的標籤」刪除列（`TagManager`），刪除入口集中到上述列表。

## Non-Goals

- 不改資料表與 API 形狀：標籤的讀取、建立、刪除與紀錄關聯都已存在；只調整 `GET /tags` 的排序。
- 標籤不能改名（沿用規格）。
- 不更動 `docs/specs/`；規格文字的同步另開 docs PR。

## Capabilities

### New Capabilities

- `record-tags`: 標籤的挑選、新增、從紀錄移除與全系統刪除，涵蓋搜尋畫面與建立、編輯表單。

### Modified Capabilities

（無）

## Impact

- `src/features/history/components/SearchOverlay.tsx`：常駐顯示全部標籤與刪除入口。
- `src/features/record/components/RecordFormCard.tsx`：標籤欄改為已選標籤加挑選入口。
- `src/features/record/components/TagManager.tsx`：拆成共用的標籤列表與刪除確認，原本的刪除列移除。
- `supabase/functions/api/services/tags.ts`：標籤列表依最近使用排序。
- 新增標籤選擇畫面（手機）與下拉列表（電腦）元件；`src/locales/zh-TW.ts` 補文案。
- 既有測試需更新：`EditRecordForm.test.tsx`（AC-EDIT-10）、`CreateRecordPage.test.tsx`（標籤輸入）、`HistoryPage.test.tsx`（搜尋畫面的標籤）。
