## Context

詳情頁屬於紀錄查閱模組（`src/features/history/`）。分支 `feat/34-record-detail` 從 `feat/33-history-list`（PR #59，尚未合併）開出，沿用 #33 的 `ActivityApi`、`ActivitySummary`、範例資料、`src/lib/apiError.ts`、`src/lib/formatActivity.ts`，以及共用的 `StatGroup`、`ActivityTag`、`LoadingState`、`ErrorState`、`Skeleton`。資料表與端點在 PR #55（草稿），熱量計算在 #29（未開始），因此本次沒有可串接的真實資料。

## Goals / Non-Goals

**Goals:**

- 完成詳情頁的畫面、狀態與前端測試（AC-DTL-01、02、04，AC-KCAL-07）。
- 定下詳情頁需要的資料介面，讓 #21、#29 依此提供。
- 之後接 Supabase 時只需新增 `api.supabase.ts` 並改 `api.ts` 的一行匯出。

**Non-Goals:**

- Supabase 串接（`api.supabase.ts`、`lib/supabase.ts`、回應驗證）：等 #55 合併且 #29 完成後，用 `/spectra-ingest` 在本 change 追加任務；追加並完成前不封存本 change。本次的 PR 用 `Refs #34`，不關閉 issue。
- 「已編輯」標示與編修紀錄、編輯／隱藏／刪除入口（FR-DTL-04、FR-DTL-05、AC-DTL-03）：屬 #36。
- 路線地圖、分段配速圖、爬升剖面、強度分布（FR-DTL-06）：規格標為後續。
- 歷史列表與詳情入口：屬 #33。
- 時區與單位偏好、英制換算：等會員偏好功能。
- 標籤的顯示與編輯：規格未列入詳情；#36 處理編修。
- 設計細修：#24 之後另開 issue。
- `MetInfoTooltip` 與移到 `src/components/` 的熱量共用元件：目前沒有第二個使用處。

## Decisions

### 熱量明細由後端提供完整列

`ActivityDetail.kcalBreakdown` 每列含速度上下限、秒數、MET 與小計。前端不用 MET 與體重相乘，也不內建 MET 表。替代方案是前端依 `kcalByMet` 自行計算，違反 NFR-KCAL-01，且 MET 表調整後舊紀錄會對不起來（FR-KCAL-06）。合計列顯示紀錄本身的 `kcal`，不加總各列。

### 資料介面與範例資料實作

在 #33 的 `ActivityApi`（`features/history/api.ts`）加上 `getActivity(id)`，`ActivityDetail` 以 `ActivitySummary` 為基礎擴充，列表與詳情的欄位來源一致。範例實作加在既有的 `api.sample.ts`，沿用其 67 筆紀錄的 id，其中一筆跑步附上熱量明細與超速、閒置區段，其餘紀錄的明細由其速度與時間推得；找不到的 id 丟出 404 `ApiError`。測試一律用 `vi.spyOn(activityApi, 'getActivity')`。

### ApiError 與格式函式沿用 #33

`src/lib/apiError.ts`（原樣取自 PR #55）與 `src/lib/formatActivity.ts` 已在 #33 分支。本次只在 `formatActivity.ts` 補詳情用到的函式（時間、爬升、速度區間、分鐘數），不改既有函式的行為。

### 元件分工

名稱依 `docs/specs/03-record-view/history.md` 的元件表：`ActivityDetailPage`（頁面）、`StatsSummary`、`KcalBreakdownTable`、`SegmentNotes`、`useActivity`。載入與錯誤沿用現有的 `LoadingState`、`ErrorState`（對應表中的 ListSkeleton / ErrorRetry）。`KcalBreakdownTable` 在 history 規格列為共用、calories 規格列為區塊；先放 `features/history/components/`，出現第二個使用處再搬。

### 顯示格式集中在 lib

換算與格式寫在 `src/lib/formatActivity.ts`（與 React 無關的純函式），與 #33 的列表共用，以符合 NFR-HIST-02。

## Implementation Contract

**路由與畫面**

- `router.tsx` 的 `/history/:activityId` 由 `PlaceholderPage` 換成 `ActivityDetailPage`，直接 import（與 #33 一致，不用 `React.lazy`）。頁首標題為「紀錄詳情」，返回鈕有上一頁時回上一頁（保留列表的排序與檢視參數），直接開啟網址時回 `/history`。
- 由上到下：紀錄標題與心情、活動類型標籤與開始日期時間、基本數據、熱量明細、未計入的區段。

**資料介面**（`features/history/types.ts`）

- `ActivityApi.getActivity(id: string): Promise<ActivityDetail>`
- `ActivityDetail`：`ActivitySummary` 的欄位（含 `title`、`mood`）加上 `movingSec`、`ascentM`（number 或 null）、`weightKg`、`kcalBreakdown`、`segments`；距離、平均速度與熱量沿用 `ActivitySummary`
- `KcalBreakdownRow`：`minKmh`（number 或 null）、`maxKmh`（number 或 null）、`met`、`durationSec`、`kcal`（未四捨五入）
- `ActivitySegment`：`idx`、`startAt`、`endAt`（epoch ms）、`status`（counted / idle / over_speed）
- 介面不含努力值（FR-EFF-05）。

**顯示格式**

| 項目 | 格式 | 例子 |
| ---- | ---- | ---- |
| 熱量 | 四捨五入整數＋大卡 | 257.6 → 258 大卡 |
| 距離 | 公里 2 位小數 | 5200 m → 5.20 km |
| 時間（`movingSec`） | 時:分:秒 | 1920 → 0:32:00 |
| 配速（健走、跑步） | 每公里秒數四捨五入後寫成 分'秒" /km | 2.5 m/s → 6'40" /km |
| 速度（自行車） | km/h 1 位小數 | 5 m/s → 18.0 km/h |
| 爬升 | 整數＋m | 35.4 → 35 m |
| 沒有資料（null，或平均速度為 0 的配速） | — | |
| 速度區間 | 只有上限「9 km/h 以下」、只有下限「12 km/h 以上」、兩者「9–12 km/h」 | |
| 區間分鐘數 | 整數時不帶小數，否則 1 位 | 1200 s → 20 分鐘；90 s → 1.5 分鐘 |
| 開始日期時間 | 沿用 `formatDate`、`formatTimeRange` 的時區與格式 | |

**未計入的區段**

- 只列 `status` 不是 counted 的區段，依 `idx` 排序；沒有時整個段落不顯示。
- 每段灰色底，文字包含相對開始時間的起訖（時:分:秒）與原因：`over_speed` 為「這段速度超過{健走｜跑步｜自行車}上限，未計入」，`idle` 為「這段沒有移動，未計入」。

**失敗情形**

- `getActivity` 丟出 `status` 404 的 `ApiError`：顯示「找不到這筆紀錄」與回首頁連結，不重試，不透露是否屬於他人。
- 其他錯誤：重試一次後顯示 `ErrorState`，按「重試」重新查詢；不顯示錯誤碼或例外訊息。
- 載入超過 300 ms 顯示骨架。

**範圍**

- 範圍內：上述畫面、介面、範例實作、格式函式、路由與文字、測試。
- 範圍外：Non-Goals 所列；不新增套件；不修改 `docs/specs/`。

**驗收**

- AC-DTL-01、AC-DTL-02、AC-DTL-04、AC-KCAL-07 各有以編號開頭的測試。
- `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run test`、`npm run build` 通過。
- 在瀏覽器以 360 px 寬開啟範例紀錄，沒有水平捲軸（NFR-COM-05）。

## Risks / Trade-offs

- [後端給的資料格式與本介面不同] → 先把介面交給 #21／#29 確認；差異只在 `api.supabase.ts` 轉換。
- [範例資料被當成真實資料] → 專案尚未部署；接上 Supabase 的任務包含移除 `api.sample.ts`。
- [PR #59 尚未合併，本分支差異包含其內容；#59 若再修改需 rebase] → #59 合併後 rebase 到 `dev` 並把 PR 的 base 改為 `dev`。
- [AC-DTL-04 的「API 回應 404」與 NFR-HIST-01 的 1.5 秒無法在本次驗證] → 本次只驗證前端收到 404 的畫面；兩項列在串接任務的驗收（效能需在部署環境以 4G 條件量測）。
- [明細各列分別四捨五入造成加總差距] → 目前每種活動最多 3 個速度區間，整數加總與合計最多差 1 大卡；區間數增加時需重新檢查。

## Open Questions

- 熱量快照需增加各區間的速度上下限與小計；資料模型規格要另開變更。
- 熱量在 Supabase 的計算位置由 #29 決定。
- 「時間」用移動時間或經過時間（暫用移動時間）。
- 閒置區段與健走、自行車超速的說明文字。
- 詳情頁網址（暫定 `/history/:activityId`）。
