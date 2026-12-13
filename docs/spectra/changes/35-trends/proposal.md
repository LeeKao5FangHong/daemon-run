涵蓋：`docs/specs/03-record-view/trends.md`；FR-TRD-01..04、06、07（只做年範圍的前端）；AC-TRD-01、02、03、06、07；NFR-TRD-01..03；NFR-COM-02、05、06、08、10、11。

## Why

趨勢的查詢與 `/api/v1/trends` 已由 21-supabase-schema 完成，但使用者沒有畫面可看自己是否進步（issue #35）。

## What Changes

- 新增趨勢頁 `/trends` 與導覽列項目。
- 週、月、年切換與前後期間，各指標和上一期比較；切換時底色滑動，系統開啟「減少動態」時直接切換。
- 年範圍（FR-TRD-07，使用者決定提前做前端）：1/1–12/31，和前一年比較。後端 `get_trend_summary` 尚未支援，所以切換器暫時不顯示「年」（`PeriodSwitcher` 的選項已註解、年的測試先跳過），後端支援後打開。
- 每週熱量堆疊長條圖（Recharts），點選一週顯示各類型熱量與合計，另有可讀的數值替代。
- 個人紀錄分左右兩張卡（3 項與 2 項），手機版上下排列。
- 目前連續運動週數：手機版是卡片，桌機版是頁首的圓環，填滿比例為目前週數除以最長週數。
- 頁首沿用通知頁的天空與山景，`NotifyPageFrame` 搬到 `src/components/PageFrame.tsx` 共用。
- 紀錄新增、編修、刪除後讓趨勢查詢失效。
- 數值依使用者的單位與時區顯示。

## Non-Goals

- 破紀錄提示（FR-TRD-05、AC-TRD-04）：結果畫面由 #31 提供，尚未存在。
- 依每週目標變更紀錄判斷連續週數（AC-TRD-10）：資料表已有（migration 20261208020000），但連續週數仍用現在的目標判斷，另開後續 issue。
- 年檢視的後端支援與 migration；配速趨勢、強度分布、文字摘要（FR-TRD-07，後續）、循序漸進提醒（FR-TRD-08，後續）。
- 套用 #24 設計稿：尚未交付。卡片樣式沿用 Penpot「15_Records_Overview」，版面照規格。
- 本 change 不修改後端程式與資料庫（共用型別 `period` 加上 `year`）。
- 年範圍的每週熱量圖不另做，仍顯示最近 8 週。

## Capabilities

### New Capabilities

- `trends-page`: 趨勢頁顯示期間總量與比較、每週熱量、個人紀錄與連續運動週數

### Modified Capabilities

（無）

## Impact

- 跨模組影響：會員（唯讀 `GET /api/v1/me/profile` 取得單位與時區）。運動紀錄、紀錄編修、通知、徽章：無。
- 相依套件新增 recharts（技術選型已列）。
- Affected code:
  - New: src/features/history/trends/, src/components/PageFrame.tsx, src/components/icons/TrophyIcon.tsx, docs/conventions/react-patterns.md（套件表）
  - Modified: src/features/history/index.ts, src/app/router.tsx, src/app/AppLayout.tsx, src/locales/zh-TW.ts, package.json, package-lock.json, src/types/api/trends.ts, src/features/history/queryKeys.ts, src/features/history/hooks/useCreateActivity.ts, src/features/history/hooks/useUpdateActivity.ts, src/features/history/hooks/useDeleteActivities.ts, src/features/notify/components/NotificationCenterPage.tsx, src/features/notify/components/NotificationSettingsPage.tsx
  - Removed: src/features/notify/components/NotifyPageFrame.tsx（搬到 components）

## Open questions

- 長條圖要顯示幾週，規格沒寫。本次暫定 8 週（到目前選取的期間為止），PR 內請團隊確認。
- NFR-TRD-01（一年資料 p95 小於 2 秒）需要部署環境與一年資料才能量測，本次不量測。
