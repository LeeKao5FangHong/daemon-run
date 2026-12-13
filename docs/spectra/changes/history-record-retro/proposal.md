## 涵蓋的規格

- `docs/specs/03-record-view/history.md`：FR-HIST-03、04、06、08；FR-DTL-05（刪除與編輯入口）；FR-DTL-06（後續，已用假軌跡做出地圖）
- `docs/specs/02-activity/README.md`：FR-REC-01、14、15
- `docs/specs/04-record-edit/record-edit.md`：FR-EDIT-02、04、08
- `docs/specs/shared/nfr-common.md`：NFR-COM-05、08

## Why

commit 2cc5b75 做的功能有一部分沒有寫進 Spectra 規格。這是事後補記，不改任何程式。

## What Changes

- 補記建立與編輯紀錄表單（含日期時間選擇）
- 補記搜尋畫面與篩選面板
- 補記詳情頁的刪除、編輯、複製、分享、下載 PDF、路線地圖
- 補記共用頁首與桌機版的置中視窗

## Non-Goals

- 修改程式或行為；與 `docs/specs/` 不一致的地方只列在 Open questions
- 已寫在 activity-history、activity-detail 的行為

## Capabilities

### New Capabilities

- `record-form`: 建立與編輯紀錄表單
- `history-search-filter`: 列表的搜尋與篩選
- `record-detail-actions`: 詳情頁的操作、共用頁首與桌機視窗

## Impact

- Affected code: src/features/record/, src/features/history/, src/app/HistoryShell.tsx, src/components/（僅記錄，未修改）
- 跨模組：運動紀錄、紀錄查閱、紀錄編修；會員、通知、徽章：無
- 沒有對應的 GitHub issue，change 名稱不帶編號

## Open questions

1. 分享、下載 PDF、複製數據、關鍵字搜尋、心情與距離篩選在 `docs/specs/` 沒有編號。
2. 路線地圖屬 FR-DTL-06（後續）。
3. 建立紀錄時標題空白會存成「開始日期-運動類型」，與 FR-REC-13 的預設標題不同。
4. 建立紀錄的距離是必填；規格的資料模型允許手動紀錄不填距離（FR-REC-01）。
