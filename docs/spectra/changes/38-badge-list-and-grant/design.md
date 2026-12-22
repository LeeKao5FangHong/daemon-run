## Context

#38 讓使用者達成條件時獲得徽章並能查看。現況（已對照程式確認）：

- 前端：`src/features/badge` 只有 `.gitkeep`；`/badges` 在 `src/app/router.tsx` 是暫時頁面；首頁與選單已有連到 `/badges` 的入口
- 後端：`GET /badges`（`supabase/functions/api/services/badges.ts` 的 `listBadges`）已有搜尋、取得時間與進度；`evaluateBadges`（`supabase/functions/_shared/compute.ts`）是預留呼叫點，目前回傳空陣列，並已被新增與編修紀錄的流程呼叫
- 資料：`badges`（含 `rule` JSON：`{ metric, threshold, activityType? }`）、`user_badges`（`progress`、`granted_at`、`revoked_at`）、`badge_grant_logs` 都已建；`supabase/seed.sql` 沒有徽章資料；`src/assets/badges` 有 12 個徽章圖示與 1 個未知圖示（`badge-unknown.svg`）
- 通知類型 `badge_earned` 已在列舉中；通知中心與共用發送函式在 #37（PR #69 尚未合併）
- 設計：Penpot「C 徽章系統」11、12、13、14、63、64（#26 尚未定稿）

這張分兩個階段，各自可驗收、可合併，避免前端列表被 #29、#31、#37 擋住。

## Goals / Non-Goals

**Goals:**

- 階段一：`/badges` 列表、搜尋、說明卡與各種狀態，使用範例資料，滿足 AC-BADGE-04、06
- 階段二：後端判斷與發放、獲得動畫、通知、前端串接後端，滿足 AC-BADGE-01、02、03、05、07
- 規格更新（#161、PR #162）：列表分區、類型篩選、狀態切換、收集進度、圖鑑與清單切換，滿足 AC-BADGE-08 到 12

**Non-Goals:**

- 期間限定徽章（FR-BADGE-07）、徽章管理後台（FR-BADGE-08）
- 已取得徽章的收回規則（待討論）：判斷時只會新增發放，不會因編修或刪除而撤銷
- 漢堡選單統一規格（Penpot 65）：2026-12-18 決定併入，範圍見「漢堡選單統一規格（Penpot 65）」
- 修改 `docs/specs`

## Decisions

### 分兩個階段、兩個 PR

階段一只動前端與範例資料，不需要 #31 的結果畫面、#29 的計算、#37 的通知，可以先合併。階段二再做後端規則、獲得動畫與通知。理由：三塊工作的相依不同，一次做完會被最慢的那張 issue 擋住。

### 前端分層與命名

依 `docs/conventions`：元件 → Hook → `api.ts` 介面 → `api.sample.ts`（階段一）／`api.http.ts`（階段二）→ `lib/apiClient.ts`。元件與 Hook 名稱照規格的元件表：`BadgeListPage`、`BadgeCategoryTabs`、`BadgeSearchInput`、`BadgeGrid`／`BadgeCard`、`BadgeDetailModal`、`BadgeProgressBar`、`BadgeEarnedOverlay`、`useBadges`。`BadgeProgressBar` 規格標為共用，放在 `src/components/`。

實際完成的元件（2026-12-18 對照程式更新）。列表依 Penpot「徽章列表」做了規格沒寫的功能，所以元件和規格的元件表不同：

| 元件 | 位置 | 用途 | 與 `docs/specs/06-badge/badge.md` 元件表 |
| --- | --- | --- | --- |
| `BadgeListPage` | `features/badge/components` | 徽章列表頁 | 相同 |
| `BadgeHeader` | 同上 | 頁首：標題、搜尋列、狀態與類型按鈕，版面同運動紀錄列表 | 規格沒有 |
| `BadgeCollectCard` | 同上 | 收集進度（已取得 ÷ 全部，圓環） | 規格沒有 |
| `BadgeStatusTabs` | 同上 | 依取得狀態切換（全部／已取得／未取得） | 取代 `BadgeCategoryTabs` |
| `BadgeFilterSheet` | 同上 | 依類型篩選（次數累積、連續達成、期間限定），按「套用」才生效 | 取代 `BadgeCategoryTabs` |
| `BadgeViewToggle` | 同上 | 清單與圖鑑檢視切換 | 規格沒有 |
| `BadgeSearchInput` | 同上 | 依名稱搜尋 | 相同 |
| `BadgeGrid`／`BadgeCard` | 同上 | 格狀排列與單一徽章 | 相同 |
| `BadgeIcon`、`BadgeName`、`BadgeNewMark`、`BadgeSkeleton` | 同上 | 圖示（找不到時換成 unknown）、名稱換行、新徽章標記、載入骨架 | 規格沒有，屬內部元件 |
| `BadgeDetailModal` | 同上 | 說明卡 | 相同 |
| `BadgeProgressBar` | `src/components` | 進度條（共用） | 相同 |
| `BadgeEarnedOverlay` | `features/badge/components` | 結果畫面的獲得動畫 | 相同 |
| `BadgeEarnedIntro`、`BadgeConfetti`、`BadgeNextDots` | 同上 | 動畫開場、彩帶、下一枚提示 | 規格沒有，屬內部元件 |
| `useBadges` | `features/badge/hooks` | 徽章列表、進度與搜尋 | 相同 |
| `evaluateBadges`（`judgeBadges`） | `supabase/functions/_shared/badges.ts` | 依規則判斷發放 | 規格寫 `badgeEvaluator` |

`docs/specs/06-badge/badge.md` 的元件表已由 #161（PR #162）改成上表的名稱：`BadgeCategoryTabs` 改為 `BadgeStatusTabs` 與 `BadgeFilterSheet`，補上 `BadgeHeader`、`BadgeCollectCard`、`BadgeViewToggle`，後端模組改為 `evaluateBadges`。表中「規格沒有」「取代」的欄位是規格修改前的比對結果。

### 暫定徽章清單只放在範例資料

MVP 徽章清單（名稱、門檻）規格沒有，所以階段一的範例資料用 `src/assets/badges` 既有的圖示檔名推出一份暫定清單，檔案頂端標明「暫定，等 MVP 清單決定後替換」，門檻數字也是暫定。不寫進 `supabase/seed.sql`；seed 要等清單決定後另做。

### 說明卡需要目標值：徽章回應新增 `target` 與 `unit`

現有回應只有 `progress`，說明卡要顯示「98 / 100 公里」就需要目標值。`target` 取自 `badges.rule.threshold`，`unit` 由 `rule.metric` 決定（距離為公里、熱量為大卡、時長為分鐘、次數為次、連續週數為週）。這是 API 契約的變更，記為 `api-endpoints` 的 MODIFIED 需求，階段二與後端判斷一起做。階段一的範例資料先帶同樣的欄位，介面不會再變。

### 判斷放在既有的 `evaluateBadges`

不新增端點。新增、匯入、編修、隱藏、取消隱藏、刪除、還原的流程（`createActivity.ts`、`changeActivity.ts`）已呼叫 `evaluateBadges`，階段二把它換成真正的規則：讀取該使用者上架中的徽章，依 `rule.metric` 計算（只算未隱藏、未刪除的紀錄），更新 `user_badges.progress`，首次達標時寫入 `granted_at` 並新增 `badge_grant_logs`。同一徽章以 `user_badges` 的複合主鍵保證不重複發放。判斷與寫入在同一個資料庫交易內，失敗一併還原。

### 判斷分成純計算與讀寫兩層，放在 `_shared/badges.ts`

現有簽名 `evaluateBadges(userId, activityId)` 沒有資料庫連線，無法讀寫。改放到新檔 `supabase/functions/_shared/badges.ts`，多收一個 service role client，兩個呼叫端一起改，`compute.ts` 的暫時實作與其測試移除。這樣也避開 PR #91 對 `compute.ts` 的大幅修改（預期只在移除暫時實作處需要解衝突）。

- 純計算 `judgeBadges`：輸入上架中的規則、使用者計入中的紀錄、已持有的徽章，輸出每個徽章的進度與是否首次達標。沒有資料庫相依，`npm run test` 直接測
- 讀寫 `evaluateBadges(admin, userId, activityId)`：讀資料、呼叫 `judgeBadges`、寫回、回傳本次新發放

### 寫入用一支資料庫函式，保證同一交易

PostgREST 一次請求只能寫一張表，進度與發放紀錄要同時成功或失敗，需要新增 migration 建立資料庫函式（只給 service role 執行），在單一交易寫 `user_badges` 與 `badge_grant_logs`，以複合主鍵擋重複發放，回傳實際新發放的徽章。通知只依這個回傳值發送。

### 獲得通知

寫入成功後，每個新徽章呼叫 `createNotification`（類型 `badge_earned`）。該函式在使用者關閉此類型、或 24 小時內已有同類型通知時回傳 null，所以一次取得多枚時可能只建立一則；是否合併成一則文字見 Open questions。

### 獲得動畫

`BadgeEarnedOverlay` 由結果畫面（#31）掛上，收到新徽章陣列後依序顯示，並提供前往 `/badges` 的連結。系統開啟「減少動態」時用淡入取代動畫（NFR-COM-07）。

## Implementation Contract

**行為**

- 階段一：開啟 `/badges` 看到依列表分區（新獲得、運動、紀錄相關、其他）排列、每區已取得排在前面的徽章，可依類型篩選、依取得狀態切換；輸入文字依名稱即時篩選並顯示符合數量；點徽章開說明卡，顯示介紹、取得條件、「目前 / 目標 單位」，已取得者顯示獲得時間，未取得者為鎖定樣式；載入超過 300 ms 顯示載入中，失敗顯示一般用語與重試
- 階段二：新增一筆讓進度達標的紀錄，後端回應含新獲得的徽章，結果畫面依序播放；再新增同類紀錄不重複發放；隱藏紀錄後進度即時下降

**介面與資料形狀**

- 徽章（前端與 API 回應）：`id`、`name`、`description`、`iconUrl`、`category`（`count`／`streak`／`limited`）、`earnedAt`（epoch 毫秒或 null）、`progress`（數字或 null）、新增 `target`（數字）、`unit`（`km`／`kcal`／`min`／`times`／`weeks`）
- 資料介面 `BadgeApi`：`getBadges(query: { q?: string }): Promise<{ items: Badge[] }>`；階段一由範例資料實作
- `evaluateBadges(admin, userId, activityId)`（`admin` 為 service role client）：回傳這次新獲得的徽章陣列；沒有新徽章回傳空陣列

**失敗情形**

- 徽章列表請求失敗：前端顯示一般用語與重試按鈕，不顯示錯誤碼；後端沿用既有錯誤格式
- 判斷失敗：徽章的寫入整個還原，紀錄照常儲存成功、回傳空陣列並記錄錯誤。紀錄在判斷前已經存好，若回傳錯誤，使用者重送會多一筆；進度在下一次紀錄變動時補上
- 找不到圖示：顯示 `badge-unknown.svg`

**本機限制**

- 這台開發機沒有 Docker、Supabase CLI、`.env.test.local`，`npm run test:db` 不能跑：migration 與資料庫讀寫層只能以假的 client 測試，需由有環境的人實跑驗證

**驗收**

- 階段一：以 `AC-BADGE-04`、`AC-BADGE-06` 開頭命名的前端測試通過；`npm run lint`、`format:check`、`typecheck`、`build` 通過；在 360 px 與桌機寬度手動看過列表與說明卡
- 階段二：以 `AC-BADGE-01`、`02`、`03`、`05`、`07` 開頭命名的測試通過（後端判斷測試放 `supabase/tests`）；判斷時間在紀錄計算後 2 秒內（NFR-BADGE-01）

**範圍**

- In scope：`src/features/badge`、`/badges` 路由、徽章範例資料、`BadgeApi`、後端 `evaluateBadges` 與徽章列表回應的目標值、獲得動畫、通知呼叫
- Out of scope：期間限定、管理後台、收回規則、修改 `docs/specs`

## Risks / Trade-offs

- 暫定徽章清單可能與最後決定的清單不同；風險由「只放範例資料、不進 seed」限制，替換時只改範例檔
- 階段二的判斷在紀錄儲存的同一個流程裡，若判斷變慢會拖慢儲存；以 NFR-BADGE-01 的 2 秒為上限，實測後再評估是否改為儲存後非同步（目前不假設）
- Penpot 與規格有出入（見 Open questions），階段一先依規格，出入處不自行決定

## 徽章清單決定（2026-12-12，使用者）

尚未寫進 issue #26，名稱與門檻仍待團隊確認。

- 「累計 1 萬步」改為「累積一萬公尺」：紀錄沒有步數，改用 distance 10 公里（暫定不限運動類型）。
- 收集類（5 枚、10 枚）保留，改規格：`rule.metric` 需新增已取得徽章數，`docs/specs/06-badge/badge.md` 另開文件 PR 修改，合併前不實作。MVP 目前只有 9 枚非收集類徽章，「收集 10 枚」達不到，門檻需再確認。
- 「七日連續達成目標」改為「連續達成一週」。週的算法後來改依第 9 項（至少 1 天即算一週），範例資料的說明文字「連續 7 天都有運動紀錄」待團隊決定名稱與門檻後一起改。
- 期間限定徽章（聖誕節、元旦）上架，但 `docs/specs/` 的 MVP 範圍不改（FR-BADGE-07 仍是後續）：上下架手動改 `status`，活動結束後維持上架，否則已取得的也會從列表消失；後端依 `starts_at`／`ends_at` 只計算期間內開始的紀錄，期限沒填齊不發放。

## 前端改接後端的決定（2026-12-18，使用者）

- 暫定清單寫成遷移檔（Open questions 第 8 項）：雲端 dev 專案也要看得到徽章。內容為範例資料中收集類以外的 11 枚，`status` 為 `active`，id 固定，之後改清單另寫遷移檔。收集類等規格修改後再加。
- 圖示放 `public/badges/`，`icon_url` 存 `/badges/<檔名>.svg`，隨前端部署；找不到時的 `badge-unknown.svg` 仍由前端打包。範例資料改用同樣的路徑。
- ~~分區維持前端依類型與單位推導（`api.http.ts`），PR 說明標為暫定，待組員確認。~~ 由下方「列表分區依規格（#161）」取代。
- 首頁的測試按鈕 `BadgeTestGrant` 依其註解在 3.1 接上後移除；元件測試預設改用範例版 `badgeApi`，與 `activityApi` 相同。

## 列表分區依規格（#161，2026-12-18，使用者）

Supersedes：「前端改接後端的決定」中「分區維持前端依類型與單位推導」一項。

使用者決定保留 Penpot 的分區，類型留在後端並用於篩選，產品規格以 #161（PR #162，分支 `docs/161-badge-list-groups`）修改；使用者指示視同已通過，先完成實作。

- 分區依規格「列表分區」依序判斷：還沒看過的已取得徽章為新獲得（`new`）；`category` 為 `limited` 為其他（`other`）；規則有 `activityType`，或單位是公里、分鐘、大卡（即指標為距離、時長、熱量）為運動（`sport`）；其餘為紀錄相關（`record`）。畫面順序為新獲得、運動、紀錄相關、其他。
- `GET /badges` 的每枚徽章新增 `activityType`（`walk`／`run`／`ride`／`null`），取自 `rule.activityType`。這是向下相容的欄位新增，留在 `/api/v1`。
- 前端的分區判斷照上面的順序寫在 `api.http.ts` 的 `groupOf`，不再依「只看單位」的暫定推導；範例資料的 `group` 也照同一規則。
- 指標用 `unit` 判斷，不另外回傳 `metric`：`unit` 與 `metric` 一對一（km↔distance、min↔duration、kcal↔kcal、times↔activity_count、days↔active_days、weeks↔active_weeks）。

## 連續達成7天（2026-12-19，使用者）

暫定徽章「連續達成一週」（`active_weeks` 1 週）一週只要動一天就拿得到，使用者決定改成「連續達成7天」：連續 7 天、當天有任何一筆紀錄就算一天，類型維持連續達成。規格 `badge.md` 在同一個 PR 先改（取得規則、Badge.rule、AC-BADGE-08、新增 AC-BADGE-13..15），issue 沿用 #38（重新打開並留言）。

- 新指標 `active_days`，單位 `days`；連續天數與週數共用同一段計算，只差區間序號（日序號／週序號，`periodOf`），今天或本週還沒有紀錄不算中斷，同一區間多筆只算一次。`active_weeks` 保留，趨勢頁與之後的徽章可能用到。
- 列表讀取時的中斷判斷也依指標：天數看最後一筆是否在昨天以前、週數看是否在上週以前，未取得的進度顯示 0。
- 徽章回應的 `unit` 列舉加入 `days`（向下相容，留在 `/api/v1`）；前端的 `BadgeUnit` 與文字「天」原本就有。
- 已取得舊徽章的使用者：使用者決定依新規則重新判斷，不符合的收回（目前只有組員的測試帳號）。新遷移檔更新徽章名稱、描述與規則，並以 SQL 算出每位使用者的最長與目前連續天數：不再符合的把 `granted_at` 清回 null、寫一筆 `revoke`（reason `rule_changed`）發放紀錄，進度改成新規則的天數。不寫 `revoked_at`：`save_badge_results` 只在 `granted_at` 為 null 時發放、不清 `revoked_at`，寫了之後再達成也會一直顯示未取得。沒有進度列的使用者在下一筆紀錄時判斷。
- 圖示沿用 `badge-active-days-7.svg`，徽章 id 不變。

## 漢堡選單統一規格（Penpot 65）

側邊選單 `MenuDrawer` 已全站共用一份，外觀照 Penpot `65_Menu_Drawer`。2026-12-18 逐項比對後，使用者決定這次只處理兩項：

- 頭像旁的名稱改用 `GET /me/profile` 的暱稱，不再寫死示意名稱；讀取中或失敗時不顯示名稱，只留吉祥物。
- 「元件展示」只在開發環境（`import.meta.env.DEV`）出現在選單與上方導覽列；網址 `/components` 不變。

其餘差異維持現狀：等級與進度條（2026-12-11 已決定拿掉）、「我的角色」（角色系統 #138）、「通知」不改名為「提醒設定」、保留「紀錄總覽」。

## Open questions

1. **MVP 徽章清單（名稱、門檻）**：規格沒有列；`src/assets/badges` 的圖示檔名可作為候選（第一次紀錄、第一次跑步／健走／騎車、累計 10,000 步、單次 300 大卡、累計 10 小時、連續 7 天、收藏 5／10 個、2026 聖誕節、2027 元旦）。需團隊決定；與 #26 一起
2. **連續達成的單位**：已決定以週為單位（2026-12-13），見第 9 項
3. **Penpot 與規格的差異**：已由 #161（PR #162）決定收集進度、狀態切換、圖鑑與清單切換列入 MVP；排序、說明卡的「去運動」按鈕與提示仍不做。原內容：Penpot 有「收集進度 67%」、「全部／已獲得／未獲得」篩選、排序（預設／時間／稀有度）、清單與圖鑑切換、說明卡的「去運動」按鈕與「再連續 4 天就能獲得」提示；規格只寫依類型分類、已取得與未取得分開、依名稱搜尋、說明卡。哪些納入 MVP 要先決定；`00-overview.md` 也把搜尋與排序列為待決定
4. **搜尋範圍**：Penpot 63 的搜尋框 placeholder 是「搜尋紀錄、標籤」，應是複製自紀錄列表；徽章只依名稱搜尋（FR-BADGE-02）。以規格為準，請設計確認
5. **已取得徽章是否收回**：規格待討論；本次不收回
6. **判斷失敗是否讓紀錄儲存一併失敗**：NFR-EDIT-03 要求重算與彙總在同一交易內，徽章判斷是否算在內需確認
7. **漢堡選單統一規格（Penpot 65）** 是否併入本 change：已決定（2026-12-18）併入，見「漢堡選單統一規格（Penpot 65）」
8. **seed 位置**：已決定（2026-12-18）用遷移檔，見「前端改接後端的決定」
9. **`active_weeks` 怎麼算**：已決定（2026-12-13，使用者）沿用趨勢頁的持續運動週數（FR-TRD-06）：週一至週日至少 1 天有紀錄算一週，本週還沒有紀錄不算中斷，與每週目標無關。曾經連續滿門檻就發放（含補登舊紀錄）；取得前進度顯示目前週數、取得後顯示最長週數。存的週數只在紀錄變動時更新，所以列表讀取時，上週和本週都沒有紀錄的未取得徽章顯示 0。`docs/specs/06-badge/badge.md` 仍寫「達成每週目標」，另開文件 PR 修改。2026-12-19：暫定徽章改用連續天數（見「連續達成7天」），規格的範例一併改成「連續 7 天都有運動紀錄」
10. **同時取得多枚時的通知**：`createNotification` 同類型 24 小時內只建一則，「每枚一則」（3.2 原寫法）做不到。要接受只通知一則並在內文列出所有名稱，還是改 #37 的去重規則
