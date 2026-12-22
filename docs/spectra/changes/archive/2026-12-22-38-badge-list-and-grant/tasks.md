## 1. 階段一：徽章列表與說明卡（範例資料，不依賴 #29、#31、#37）

- [x] 1.1 徽章型別與資料介面（設計：前端分層與命名；暫定徽章清單只放在範例資料）：新增 `Badge`（含 `target`、`unit`）與 `BadgeApi.getBadges({ q })`，由範例資料實作，範例檔頂端標明「暫定清單，MVP 清單決定後替換」，門檻為暫定值，不寫入 `supabase/seed.sql`。驗證：`npm run typecheck` 通過；範例資料的測試確認依名稱搜尋只回傳名稱含關鍵字的徽章（AC-BADGE-06）
- [x] 1.2 `useBadges` Hook 與載入、空、錯誤狀態：載入超過 300 ms 顯示載入中，失敗顯示一般用語與重試、不顯示錯誤碼，沒有徽章顯示空狀態（NFR-COM-08）。驗證：Hook 與狀態的測試通過 [after: 1.1]
- [x] 1.3 列表元件（需求：Badge list groups badges and separates earned from unearned）：`BadgeListPage`、`BadgeCategoryTabs`、`BadgeGrid`／`BadgeCard`，依類型分組、已取得與未取得分開，圖示延遲載入並在找不到時顯示 `badge-unknown.svg`（FR-BADGE-01、NFR-BADGE-03）。驗證：元件測試確認 1 個已取得、2 個未取得的徽章分組與標示正確 [after: 1.2]
- [x] 1.4 搜尋（需求：Badge search filters by name）：`BadgeSearchInput` 依名稱即時篩選、顯示符合數量、無結果時顯示空結果訊息且輸入可再編輯（FR-BADGE-02）。驗證：測試名稱以 `AC-BADGE-06` 開頭，搜尋「跑步」只顯示名稱含「跑步」的徽章 [after: 1.3]
- [x] 1.5 說明卡（需求：Badge detail card shows condition, progress and earned time）：`BadgeDetailModal` 與共用的 `BadgeProgressBar`（放 `src/components/`），顯示介紹、取得條件、「目前 / 目標 單位」，已取得者顯示獲得時間，未取得者為鎖定樣式；可用鍵盤開關、焦點可見（FR-BADGE-03、NFR-COM-06）。驗證：測試名稱以 `AC-BADGE-04` 開頭，累計 98 公里時顯示「98 / 100 公里」 [after: 1.3]
- [x] 1.6 路由與文字：`/badges` 由暫時頁面改為 `BadgeListPage`；新增的文字放進 `src/locales/zh-TW.ts`（NFR-COM-11）。驗證：路由測試確認首頁入口導向 `/badges` 並顯示列表 [after: 1.4, 1.5]
- [x] 1.7 階段一驗收：`npm run lint`、`format:check`、`typecheck`、`build`、`test` 全數通過；在 360 px 與桌機寬度手動看過列表、搜尋與說明卡，無水平捲軸（NFR-COM-05）。驗證：貼出各指令結果與手動檢查紀錄 [after: 1.6]

## 2. 階段二：取得規則與後端（分支 `feat/38-badge-evaluate`）

- [x] 2.1 次數累積判斷（需求：Badges are evaluated after every record change；設計：判斷分成純計算與讀寫兩層）：`supabase/functions/_shared/badges.ts` 的 `judgeBadges` 依 `rule.metric`（`activity_count`／`distance`／`duration`／`kcal`）、`threshold`、`activityType` 累計未隱藏、未刪除的紀錄，輸出進度與首次達標（FR-BADGE-04）。驗證：單元測試名稱以 `AC-BADGE-01`、`AC-BADGE-05` 開頭，98 km 再加 3 km 判定達標、隱藏 5 km 後進度為 93 / 100 km
- [x] 2.2 不重複發放、不收回（需求：A badge is never granted twice）：已持有的徽章只更新進度，不再回報新發放；條件不再符合時保留 `granted_at`（FR-BADGE-04、NFR-BADGE-02）。驗證：單元測試名稱以 `AC-BADGE-03` 開頭，已取得後再新增一筆沒有新發放 [after: 2.1]
- [x] 2.3 寫入與呼叫端（migration 已在驗證用專案實跑，交易回復與 2 秒上限有資料庫測試；設計：判斷放在既有的 `evaluateBadges`）（設計：寫入用一支資料庫函式）：新增 migration 的資料庫函式在單一交易寫 `user_badges` 與 `badge_grant_logs`（FR-BADGE-06）；`evaluateBadges(admin, userId, activityId)` 取代 `compute.ts` 的暫時實作，`createActivity.ts`、`changeActivity.ts` 改呼叫它。驗證：以假的 client 測試讀取條件與寫入內容、`npm run typecheck` 通過；migration 的交易回復與 2 秒上限（NFR-BADGE-01）需在有資料庫的環境跑 `npm run test:db`，本機不能驗證 [after: 2.2]
- [x] 2.4 徽章列表回應新增 `target` 與 `unit`（需求：The badge list endpoint returns active badges with the user's earned time，`api-endpoints` MODIFIED）：`badgeSchema`、`listBadges`、OpenAPI 一起改，沒有 `user_badges` 列時 `progress` 仍為 null。驗證：以假的 client 測試 98 km 的距離徽章回傳 progress 98、target 100、unit `km`
- [x] 2.5 連續達成判斷 `active_weeks`：沿用趨勢頁持續運動週數的算法（design Open questions 第 9 項），曾經連續滿門檻就發放，中斷時列表的未取得進度顯示 0。驗證：`badges.test.ts` 與 `services/badges.test.ts` 的連續週數測試 [after: 2.1]

## 3. 階段二：獲得動畫、通知與串接（3.1、3.3 Blocked by #31、#26）

- [x] 3.1 `BadgeEarnedOverlay`（需求：Earned badges are announced on the result screen and by notification）：結果畫面收到新徽章陣列後依序顯示，提供前往 `/badges` 的連結；系統開啟減少動態時改為淡入（FR-BADGE-05、NFR-COM-07）。驗證：測試名稱以 `AC-BADGE-02`、`AC-BADGE-07` 開頭，兩個徽章依序顯示、減少動態時不播放動畫 [after: 2.2]（已接上：結果畫面顯示建立回應裡取得的徽章；沒有保存紀錄的路徑不顯示。手動建立後目前直接回列表、沒有結果畫面，所以不播動畫，只有通知）
- [x] 3.2 獲得通知（後端，#37 已合併）：寫入回傳的新徽章呼叫 `createNotification`（`badge_earned`，連到 `/badges`）；沒有新發放不呼叫；通知失敗不讓紀錄儲存失敗。多枚的通知方式依 Open questions 第 10 項，決定前為一則並在內文列出所有名稱。驗證：測試確認新發放時呼叫 1 次、沒有新發放不呼叫、呼叫丟錯時仍回傳徽章 [after: 2.3]
- [x] 3.5 暫定徽章清單與圖示（設計：前端改接後端的決定）：12 個圖示移到 `public/badges/`（`badge-unknown.svg` 留在 `src/assets/badges`），範例資料改用 `/badges/<檔名>.svg`；新增遷移檔寫入收集類以外的 11 枚暫定徽章（固定 id、`active`，期間限定徽章依台灣時間填 `starts_at`／`ends_at`）。驗證：本機資料庫套用遷移後 `GET /badges` 回傳 11 枚；`npm run test` 通過
- [x] 3.3 前端改接後端（HTTP 版 `api.http.ts` 與測試已完成；分區暫由前端依類型與單位推導，PR 說明標為暫定）：`badgeApi` 改指向 HTTP 版，`src/test/setup.ts` 讓元件測試預設用範例版；移除首頁的 `BadgeTestGrant`。驗證：以 mock 的 `apiClient` 測試請求與欄位對應，並用後端的回應 schema 驗證；`npm run test` 通過 [after: 2.4, 3.5]
- [x] 3.6 漢堡選單統一（設計：漢堡選單統一規格（Penpot 65））：選單名稱改用個人資料的暱稱（`useProfile`），讀取中或失敗時不顯示名稱；「元件展示」只在開發環境出現在選單與上方導覽列。驗證：`AppLayout` 或 `AppShell` 的測試確認選單顯示暱稱、正式環境沒有「元件展示」
- [x] 3.4 階段二驗收：`npm run lint`、`format:check`、`typecheck`、`build`、`test` 與資料庫測試全數通過，AC-BADGE-01 到 07 各有一條測試對應。驗證：貼出各指令結果 [after: 3.1, 3.2, 3.3, 3.5, 3.6]

## 4. 列表分區依規格（#161、PR #162）

變更說明：1.3 已完成的「依類型分組」與 3.3 的「前端依類型與單位推導」由 design「列表分區依規格（#161）」取代；下列 4.1、4.2 是補正，已完成的紀錄保留不改。

- [x] 4.1 徽章列表回應新增 `activityType`（需求：The badge list endpoint returns active badges with the user's earned time，`api-endpoints` MODIFIED）：`src/types/api` 的徽章 schema、`supabase/functions/api/services/badges.ts` 的 `listBadges` 與 OpenAPI 一起改，值取自 `rule.activityType`，規則沒有指定時為 `null`。驗證：`services/badges.test.ts` 以假的 client 確認「第一次跑步」回傳 `run`、「第一次紀錄」回傳 `null`
- [x] 4.2 前端分區照規格（需求：Badge list shows badges in sections with category filter and status switch）：`api.http.ts` 的 `groupOf` 依序判斷 `limited`→其他、有 `activityType` 或單位為 km／min／kcal→運動、其餘→紀錄相關；`Badge` 型別帶 `activityType`；範例資料的分區照同一規則。驗證：`api.http.test.ts` 測各分區的對應；`BadgeListPage.test.tsx` 測試名稱以 `AC-BADGE-08` 開頭，「第一次跑步」「累計 300 大卡」在運動、「第一次紀錄」「連續達成一週」在紀錄相關、「2026 聖誕節」在其他 [after: 4.1]
- [x] 4.3 篩選、狀態切換、收集進度與檢視切換的驗收測試（需求：Badge list shows badges in sections…、Badge list shows the collection progress、Badge list switches between grid and list views）：功能已在階段一照 Penpot 完成，這裡補上對應 AC 的測試，行為不符時修正元件。驗證：`BadgeListPage.test.tsx` 有以 `AC-BADGE-09`、`AC-BADGE-10`、`AC-BADGE-11`、`AC-BADGE-12` 開頭的測試，分別確認只選「連續達成」只顯示連續達成、切到「未取得」只顯示 2 枚、11 枚取得 3 枚顯示 27% 且搜尋後不變、預設圖鑑且清單顯示獲得日期與「未獲得」
- [x] 4.4 規格更新驗收：`npm run lint`、`typecheck`、`build`、`test` 與 `npm run test:db` 通過，AC-BADGE-08 到 12 各有測試對應。驗證：貼出各指令結果 [after: 4.2, 4.3]

## 5. 連續達成7天（2026-12-19 追加，見 design「連續達成7天」）

- [x] 5.1 規格：`docs/specs/06-badge/badge.md` 取得規則補上連續天數、連續週數、進度與規則改變時重新判斷；Badge.rule 加入 `active_days`；AC-BADGE-08 範例名稱改成「連續達成7天」；新增 AC-BADGE-13..15；同步 `covers` 與 `INDEX.md`。驗證：`spectra validate` 通過、編號連續
- [x] 5.2 連續天數判斷（需求：Consecutive days count days with at least one activity）：`_shared/badges.ts` 新增 `active_days`，與 `active_weeks` 共用區間計算（FR-BADGE-04）。驗證：`badges.test.ts` 以 `AC-BADGE-13`、`AC-BADGE-14`、`AC-BADGE-15` 開頭的測試，另測中斷歸零、跨月跨週、補登與已取得顯示最長天數
- [x] 5.3 徽章列表回應（需求：The badge list endpoint returns active badges with the user's earned time）：`services/badges.ts` 的單位對應 `active_days`→`days`、中斷判斷依指標；`src/types/api/notifications.ts` 的 `unit` 加入 `days`。驗證：`services/badges.test.ts` 的連續天數測試（單位、昨天有紀錄、中斷歸零、已取得不歸零）
- [x] 5.4 遷移檔（需求：Changing a badge rule re-evaluates earned badges）：`20261222020000_badge_streak_days.sql` 更新暫定徽章 `…000000000009` 的名稱、描述與規則，依新規則重新判斷已有進度的使用者並寫入 revoke 紀錄。驗證：本機暫時資料庫套用後，3 天連續者收回並寫 revoke、7 天連續（含同日多筆）者保留且進度 7、中斷者進度為目前天數、含隱藏紀錄而不滿 7 天者收回
- [x] 5.5 範例資料與前端測試：`api.sample.ts` 改名、目標 7、單位天；`BadgeListPage.test.tsx` 的 AC-BADGE-08、09 改用新名稱。驗證：`npm run test` 的徽章相關測試通過
- [x] 5.6 驗收：`npm run lint`、`format:check`、`typecheck`、`test` 通過；合併後部署到 dev 專案（遷移與 api 函式），用測試帳號確認說明卡顯示「目前 / 7 天」。驗證：貼出各指令結果與部署後的檢查 [after: 5.1, 5.2, 5.3, 5.4, 5.5]
  - 結果（2026-12-22）：`lint`、`format:check`、`typecheck` 通過；`test` 1332／1333 通過，失敗的是 `ComponentShowcasePage.test.tsx` 在整套測試時偶發逾時，與徽章無關，單獨執行會通過
  - 部署：PR #181 合併後由 `deploy-dev.yml` 自動部署；`cloud-update` 比對 dev 專案，遷移 `20261222020000_badge_streak_days.sql` 已套用、api 函式與 Auth 設定都沒有差異
  - 畫面：以測試帳號在 https://daemon-run.vercel.app 確認「連續達成7天」說明卡顯示「目前 / 7 天」
