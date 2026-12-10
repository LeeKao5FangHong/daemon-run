涵蓋：`docs/specs/03-record-view/trends.md`；FR-TRD-01..04、06；AC-TRD-01、02、03、06、07；NFR-TRD-01..03；NFR-COM-02、05、06、08、10、11。

## Why

趨勢的查詢與 `/api/v1/trends` 已由 21-supabase-schema 完成，但使用者沒有畫面可看自己是否進步（issue #35）。

## What Changes

- 新增趨勢頁 `/trends` 與導覽列項目。
- 週、月切換與前後期間，各指標和上一期比較。
- 每週熱量堆疊長條圖（Recharts），點選一週顯示各類型熱量與合計，另有可讀的數值替代。
- 個人紀錄清單與連續運動週數卡片。
- 數值依使用者的單位與時區顯示。

## Non-Goals

- 破紀錄提示（FR-TRD-05、AC-TRD-04）：結果畫面由 #31 提供，尚未存在。
- 依每週目標變更紀錄判斷連續週數：`WeeklyGoalChange` 與相關 AC 在 PR #66，尚未合併進 dev；目前後端用現在的目標判斷。
- 年檢視、配速趨勢、強度分布、文字摘要（FR-TRD-07，後續）、循序漸進提醒（FR-TRD-08，後續）。
- 套用 #24 設計稿：尚未交付。卡片樣式沿用 Penpot「15_Records_Overview」，版面照規格。
- 後端與資料庫不修改。

## Capabilities

### New Capabilities

- `trends-page`: 趨勢頁顯示期間總量與比較、每週熱量、個人紀錄與連續運動週數

### Modified Capabilities

（無）

## Impact

- 跨模組影響：會員（唯讀 `GET /api/v1/me/profile` 取得單位與時區）。運動紀錄、紀錄編修、通知、徽章：無。
- 相依套件新增 recharts（技術選型已列）。
- Affected code:
  - New: src/features/history/trends/
  - Modified: src/features/history/index.ts, src/app/router.tsx, src/app/AppLayout.tsx, src/locales/zh-TW.ts, package.json, package-lock.json
  - Removed: none

## Open questions

- 長條圖要顯示幾週，規格沒寫。本次暫定 8 週（到目前選取的期間為止），PR 內請團隊確認。
- NFR-TRD-01（一年資料 p95 小於 2 秒）需要部署環境與一年資料才能量測，本次不量測。
