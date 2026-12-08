## 涵蓋的規格

- `docs/specs/03-record-view/history.md`：FR-DTL-01、FR-DTL-02、FR-DTL-03；NFR-HIST-01、NFR-HIST-02；AC-DTL-01、AC-DTL-02、AC-DTL-04
- `docs/specs/02-activity/calories.md`：FR-KCAL-07；NFR-KCAL-01、NFR-KCAL-02；AC-KCAL-07
- `docs/specs/shared/nfr-common.md`：NFR-COM-02、NFR-COM-05、NFR-COM-06、NFR-COM-08、NFR-COM-10、NFR-COM-11

對應 GitHub issue #34（里程碑 MVP）。

## Why

使用者目前沒有地方能看單筆紀錄的內容與熱量是怎麼算出來的。#34 需要的後端（#21、#28、#29、#31）尚未完成，先把詳情頁的前端與資料介面做好，後端完成後只需補上串接。

## What Changes

- 新增紀錄詳情頁 `/history/:activityId`：活動類型、開始日期時間、時間、距離、配速（健走、跑步）或速度（自行車）、爬升、熱量。
- 熱量明細表：每個速度區間一列（區間、分鐘數、MET、小計），加上使用的體重與合計。小計與速度區間由後端提供，前端只做顯示。
- 閒置與超速區段以灰色顯示，並附文字原因。
- 紀錄不存在或不屬於自己時顯示「找不到這筆紀錄」。
- 載入中顯示骨架，載入失敗顯示一般用語與重試。
- 詳情頁標題顯示紀錄的標題與心情（與 #33 列表一致，PR #53 已合併）。
- 在 #33 既有的資料介面 `ActivityApi` 加上 `getActivity`，目前使用既有的範例資料實作。

## Non-Goals

見 design.md 的 Goals / Non-Goals。

## Capabilities

### New Capabilities

- `activity-detail`: 單筆紀錄詳情的基本數據、熱量明細、未計入區段說明，以及找不到紀錄的處理

### Modified Capabilities

(none)

## Impact

- Affected specs: `activity-detail`（新增）
- Affected code:
  - New: src/features/history/hooks/useActivity.ts, src/features/history/components/ActivityDetailPage.tsx, src/features/history/components/StatsSummary.tsx, src/features/history/components/KcalBreakdownTable.tsx, src/features/history/components/SegmentNotes.tsx
  - Modified: src/features/history/api.ts, src/features/history/api.sample.ts, src/features/history/types.ts, src/features/history/queryKeys.ts, src/features/history/index.ts, src/lib/formatActivity.ts, src/app/router.tsx, src/locales/zh-TW.ts
  - Removed: (none)
- 相依：分支從 `feat/33-history-list`（PR #59，尚未合併）開出，沿用其 `ApiError`、`formatActivity`、`ActivityApi`、範例資料與路由；PR 的 base 先指向 `feat/33-history-list`，#59 合併後改為 `dev`。
- 套件：不新增。

## 跨模組影響

- 紀錄查閱：本次實作；列表（#33）的詳情入口改指向本頁。
- 紀錄編修：#36 之後會在詳情頁加上「已編輯」標示與編輯、隱藏、刪除入口，本次不放。
- 運動紀錄：熱量明細的資料需要 #21、#29 依本次介面提供。
- 會員、通知、徽章：無。

## Open questions

1. 後端的熱量快照目前只規劃「MET → 分鐘數」（`kcalByMet`），沒有各區間的速度上下限與熱量小計；速度區間在 PR #55 的內部資料表，前端讀不到。需要 #21／#29 提供，資料模型規格也要另開變更補上。
2. 熱量在 Supabase 的哪裡計算（PR #55 目前規劃 Edge Function），由 #29 決定。
3. 基本數據的「時間」是移動時間（`movingSec`）還是經過時間（`elapsedSec`），規格未指定。暫用移動時間，與平均速度的分母一致；需與 #33 列表一致。
4. 閒置區段的說明文字規格沒有給。暫用「這段沒有移動，未計入」。
5. 超速說明只有跑步的例句。健走、自行車沿用同一句型替換活動名稱。
6. 時區與單位偏好（會員模組）尚未開發。暫以瀏覽器時區顯示日期時間、以公制顯示。
7. 詳情頁網址 `/history/:activityId` 規格未指定，暫定。
8. PR #53 已合併，但 `FR-DTL-01` 的基本數據清單沒有列出標題與心情。暫時與列表一致，在頁首顯示標題與心情；標籤本次不顯示（資料介面只有 `getTags`，詳情是否帶標籤待規格決定）。
