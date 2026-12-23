## Context

- 設計來源是 Penpot 頁面「F 運動中 Ｇ運動紀錄延伸」的 `56_Search_Typing`：返回鈕加搜尋列，下方有「偵測到標籤」（綠底粗框膠囊）、「以關鍵字搜尋」、「最近搜尋」三區。
- 現況：`SearchOverlay` 只在輸入文字後列出符合的標籤，且無刪除鈕；`RecordFormCard` 的標籤欄是純文字輸入（用頓號分隔），輸入框下方由 `TagManager` 另列「我的標籤」並可刪除；`useTags`、`useDeleteTag`、`resolveTagIds` 與標籤 API 已存在。
- 規格 FR-EDIT-12 已規定刪除標籤會從所有紀錄移除；本變更的挑選畫面、下拉列表與紀錄內移除標籤，在 `docs/specs/` 都沒有寫，標為暫定，規格文字另開 docs PR 同步。

## Goals / Non-Goals

**Goals:**

- 搜尋畫面常駐全部標籤，每個標籤可全系統刪除。
- 建立與編輯紀錄的標籤欄支援挑選、輸入新增，並以「#內容 X」顯示已選標籤。
- 手機版點輸入框開出與 56 相同樣式的挑選畫面，電腦版在輸入框下方展開列表。
- 兩種刪除（從這筆紀錄移除、全系統刪除）的範圍與確認文字清楚區分。

**Non-Goals:**

- 不改資料表、不新增套件。
- 標籤不能改名。
- 不改搜尋的最近搜尋與關鍵字區塊。
- 不調整紀錄列表與詳情頁顯示標籤的方式。

## Decisions

### 共用 TagList 元件

搜尋畫面、手機挑選畫面、電腦下拉列表都要「標籤膠囊加 X 加確認刪除」，因此把 `TagManager` 的刪除確認抽成共用的 `TagList`：接收標籤陣列與 `onPick`，內含刪除確認框與 `useDeleteTag`。原本的 `TagManager` 刪除列移除。替代方案是三處各寫一份，會讓刪除文案與錯誤處理分岔，不採用。

### 紀錄內移除與全系統刪除用不同確認框

紀錄內移除是表單暫存狀態（儲存時才寫入），確認框標題為「從這筆紀錄移除『X』？」；全系統刪除沿用既有 `deleteTagTitle` 文案。兩個框用不同標題與說明，避免使用者誤以為整個標籤被刪。

### 以 md 斷點切換手機與電腦行為

表單已用 Tailwind `md:` 斷點切換版面，標籤欄沿用同一個斷點（768px），以 `matchMedia('(min-width: 768px)')` 的 hook 判斷；替代方案是用 CSS 同時渲染兩套再隱藏，會讓兩套焦點管理與測試重複，不採用。

### 全系統刪除後同步表單

`useDeleteTag` 成功後，表單把該名稱從已選標籤移除（沿用 `TagManager.onDeleted` 的行為），以免儲存時又用 `resolveTagIds` 重新建立剛刪掉的標籤。

### 最近標籤由後端排序

`GET /tags` 原本依名稱排序，改成最近使用的在前：後端 `listTags` 帶出每個標籤對應紀錄的開始時間，取最新的那一筆（已刪除的紀錄不算），沒用過的排後面並依建立時間新的在前。資料表沒有「標籤被加上的時間」，所以用紀錄開始時間近似「最近使用」，不新增欄位與 migration。替代方案是在 `activity_tags` 加 `created_at`，更準確但要動共用的 dev 資料庫，不採用。API 回應形狀不變，前端只依回傳順序顯示。

### 標籤輸入規則沿用

輸入框以 Enter、逗號、頓號、空格確認，開頭的 `#` 忽略，重複的合併；與現有 `tagNames` 解析一致，提交仍送 `tagNames: string[]`，不改 API。

## Implementation Contract

**In scope**

- `src/features/history/components/SearchOverlay.tsx`：標籤區常駐，依輸入文字過濾，標籤右方有 X。
- `src/features/record/components/RecordFormCard.tsx`：標籤欄改為已選標籤膠囊加輸入框；移除 `TagManager` 刪除列。
- 新增 `TagList`、`TagPickerSheet`（手機全螢幕）、`TagDropdown`（電腦）與 media query hook；`src/locales/zh-TW.ts` 補文案。

**Out of scope**

- 資料表、API schema、`docs/specs/` 文字。

**Interfaces**

- `TagList({ tags, onPick, onDeleted? })`：點膠囊本體呼叫 `onPick(tag)`；點 X 開全系統刪除確認，成功後呼叫 `onDeleted(name)`。
- 表單狀態：已選標籤以 `string[]` 保存，提交時直接作為 `tagNames`。

**Failure modes**

- 全系統刪除失敗：確認框內顯示 `deleteTagError`，標籤與表單狀態不變。
- 標籤清單載入失敗或為空：搜尋畫面不顯示標籤區；表單仍可輸入新標籤。

**Acceptance**

- 以 `record-tags` 規格各 Scenario 為準；既有 AC-EDIT-10 測試改為從標籤列表刪除後仍通過。
- `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm test` 通過。
