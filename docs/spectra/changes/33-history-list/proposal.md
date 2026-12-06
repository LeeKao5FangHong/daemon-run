## 涵蓋的規格

- `docs/specs/03-record-view/history.md`：FR-HIST-01、FR-HIST-02、FR-HIST-05、FR-HIST-09、FR-HIST-10、FR-HIST-11；NFR-HIST-01、NFR-HIST-02；AC-HIST-01、AC-HIST-04、AC-HIST-06（列表部分）、AC-HIST-07、AC-HIST-08
- 前提：紀錄的標題、心情與標籤來自 PR #53；FR-HIST-01、FR-HIST-09、FR-HIST-10、FR-HIST-11、AC-HIST-06..08 來自 PR #57。兩者尚未合併，使用者決定先實作；本分支的 `docs/specs/` 目前還沒有這些內容
- 移出本變更：FR-HIST-03、FR-HIST-08 的操作介面與 AC-HIST-02、AC-HIST-05（類型、標籤篩選）。使用者決定之後收進「篩選」面板，另行製作。FR-HIST-04（顯示已隱藏）改以紀錄區最上方的開關實作，AC-HIST-03 以網址 `hidden=1` 驗證
- `docs/specs/shared/nfr-common.md`：NFR-COM-02、NFR-COM-05、NFR-COM-06、NFR-COM-08、NFR-COM-10、NFR-COM-11

對應 GitHub issue #33（里程碑 MVP）。

## Why

使用者目前無法回顧過去的運動紀錄，之後的紀錄詳情（#34）也需要列表作為入口。#33 需要的後端（#21、#28、#31）尚未完成，先把列表的前端與資料介面做好，後端完成後只需補上串接。

## What Changes

- 新增歷史列表頁 `/history`，依日期新到舊排列；每筆版面依設計稿，顯示：標題、熱量、平均配速（健走、跑步）或平均速度（自行車）、活動類型、日期與起訖時間、距離、心情、「詳細」入口；不顯示標籤（FR-HIST-09）。
- 每次載入 20 筆，捲到底自動載入下一批（出現滑到底提示、箭頭、轉圈與回彈）；全部載入後在底部再往下拉會回彈並露出「已經到底啦！快去運動吧！」。
- 頁首依 Penpot「紀錄-圖鑑」：早晨漸層背景（手機版放山與隨機飄移的雲）、返回鍵與標題「運動紀錄查詢」、搜尋列、檢視切換鈕、「建立」「選取」與排序；捲動時固定在上方。電腦版（1024 px 以上）依「25-D03c_List_ShowHidden」另有版面，清單與圖鑑依日期分區。手機版此頁不顯示通知與選單按鈕。
- 清單與圖鑑（兩欄卡片）檢視切換，預設清單，狀態保存在網址。
- 搜尋列是可輸入文字的欄位，但還不會過濾紀錄，「篩選」只放外觀、暫時停用。排序（新到舊、舊到新、熱量、速度）、選取與刪除（確認後才刪除）都可使用。「建立」前往新增紀錄的暫時頁面。
- 頁首只有漸層部分有底色，紀錄可捲到「建立」「選取」按鈕下方。檢視切換鈕在清單顯示格狀圖示，在圖鑑顯示三線圖示。
- 日期時間依瀏覽器時區顯示。
- 紀錄區最上方有「顯示已隱藏」開關（跟著紀錄捲走），往下捲到開關離開畫面後出現「回最頂」按鈕；頁面上不放類型與標籤控制項，網址帶 `type`、`tag`、`hidden` 時資料仍依條件顯示，供之後的篩選面板沿用。
- 沒有紀錄時顯示空狀態與「新增紀錄」按鈕。
- 篩選後沒有結果時，依 Penpot 畫面「58_No_Results」顯示吉祥物、「查無符合的紀錄」與「清除條件」按鈕。
- 載入中只有紀錄區顯示與卡片同尺寸的骨架（超過 300 ms 才出現），頁首與搜尋列照常顯示；載入失敗顯示一般用語與重試。
- 導覽列與選單加入「運動紀錄」。
- 建立紀錄查閱共用的資料介面、顯示格式函式與 `ApiError`，目前使用固定範例資料的實作。

## Non-Goals

見 design.md 的 Goals / Non-Goals。

## Capabilities

### New Capabilities

- `activity-history`: 歷史列表的內容、分頁載入、清單與圖鑑檢視、固定頁首與空狀態

### Modified Capabilities

(none)

## Impact

- Affected specs: `activity-history`（新增）
- Affected code:
  - New: src/features/history/api.ts, src/features/history/api.sample.ts, src/features/history/types.ts, src/features/history/queryKeys.ts, src/features/history/index.ts, src/features/history/hooks/useActivities.ts, src/features/history/hooks/useTags.ts, src/features/history/hooks/useHistoryFilters.ts, src/features/history/activityText.ts, src/features/history/components/HistoryPage.tsx, src/features/history/components/HistoryHeader.tsx, src/features/history/components/ViewModeToggle.tsx, src/features/history/components/ActivityList.tsx, src/features/history/components/ActivityListItem.tsx, src/features/history/components/ActivityGrid.tsx, src/features/history/components/ActivityCard.tsx, src/components/icons/GridIcon.tsx, src/components/icons/SortIcon.tsx, src/lib/formatActivity.ts, src/lib/apiError.ts, src/lib/apiError.test.ts, src/test/intersection.ts, src/app/HistoryRoute.tsx, src/features/history/components/SortMenu.tsx, src/features/history/components/SelectMark.tsx, src/features/history/components/DeleteConfirmDialog.tsx, src/features/history/components/LoadMoreArea.tsx, src/features/history/components/LoadMoreTrigger.tsx, src/features/history/components/HistorySkeleton.tsx, src/features/history/components/HeaderScenery.tsx, src/features/history/components/BackToTopButton.tsx, src/features/history/hooks/useSelection.ts, src/features/history/hooks/useDeleteActivities.ts, src/features/history/hooks/usePullRebound.ts, src/features/history/hooks/useScrollingDown.ts, src/features/history/hooks/useScrolledDown.ts, src/features/history/hooks/useScrollbarWidth.ts, src/components/icons/ArrowDownIcon.tsx
  - Modified: src/app/router.tsx, src/app/AppLayout.tsx, src/components/AppShell.tsx, src/components/EmptyState.tsx, src/app/showcase/IconShowcase.tsx, src/components/icons/Icon.test.tsx, src/locales/zh-TW.ts, src/styles/index.css, src/test/setup.ts
  - Removed: (none)
- 相依：分支從 `chore/20-design-components`（PR #51）開出，使用其共用元件；`src/lib/apiError.ts` 與其測試原樣取自 PR #55。
- 套件：不新增。

## 跨模組影響

- 紀錄查閱：本次實作；#34 之後沿用本次的資料介面與格式函式。
- 紀錄編修：列表依 hidden 過濾、不含已刪除紀錄；隱藏與刪除的操作在 #36。
- 運動紀錄：「新增紀錄」按鈕之後指向 #31 的頁面；標題、心情、標籤的輸入屬運動紀錄與紀錄編修，後端欄位需由 #21 提供。
- 會員、通知、徽章：無。

## Open questions

1. 類型、標籤與「顯示已隱藏」的「篩選」面板需另開 issue；完成前 FR-HIST-03、04、08 沒有操作介面。
2. 「58_No_Results」的說明文字照設計稿用「換個關鍵字，或調整篩選條件試試看」；其中「關鍵字」指的搜尋功能不在本次範圍，需向設計確認。
3. 類型篩選與標籤篩選同時使用時的關係，規格未指定。資料介面暫定兩者都要符合。
4. 「新增紀錄」與點單筆紀錄的目的頁面尚未開發。暫定網址 `/record/new`、`/history/:activityId`，先顯示暫時頁面。
5. 時區偏好（會員模組）尚未開發，暫以瀏覽器時區顯示，與時區自動帶入一致（FR-AUTH-02、FR-PROF-04）。單位暫以公制顯示。
6. 列表網址 `/history` 與其查詢參數規格未指定，暫定。
7. PR #53 合併前若有修改，本提案需同步更新；issue #33 的對應規格尚未列出 FR-HIST-08、FR-HIST-09；PR #55 的資料表尚未包含標題、心情與標籤。
