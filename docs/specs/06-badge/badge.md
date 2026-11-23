---
id: badge
title: 06 徽章
module: badge
covers: [FR-BADGE-01..08, NFR-BADGE-01..03, AC-BADGE-01..07, Badge, UserBadge, BadgeGrantLog]
depends_on: [../02-activity/README.md, ../05-notification/notification.md, ../shared/nfr-common.md]
status: draft
---

# 06 徽章

使用者達成指定的運動條件後，系統自動發出徽章。徽章只依前台看得到的指標判斷（次數、距離、時長、熱量、連續運動週數），不用努力值。

## 使用者介面

- **徽章列表**：依取得條件分類（次數累積、連續達成、期間限定），可搜尋；已取得與未取得分開顯示。
- **說明卡**：徽章介紹、取得條件與目前進度；已取得的加上獲得時間。
- **獲得動畫**：紀錄計算完成後若取得新徽章，在紀錄結束畫面播放動畫，可前往徽章列表；同時發一則 App 內通知（見 [05 通知](../05-notification/notification.md)）。

## 取得規則

| 類型 | 判斷方式 | 範例 |
| --- | --- | --- |
| 次數累積 | 累計指標達到門檻 | 累計跑步 100 公里、完成 50 次運動 |
| 連續達成 | 系統自動判斷使用者紀錄，連續達成區間數 | 連續 4 週達成每週目標 |
| 期間限定 | 只計算活動開始到結束之間的紀錄，到期自動上架、下架 | 12 月內累計消耗 5,000 大卡 |

- 每筆紀錄計算完成（含編修後重算）時，重新判斷該使用者所有上架中的徽章。
- 隱藏與已刪除的紀錄不計入。

## 徽章管理

- **徽章定義**：新增、編輯、刪除；基本資訊為名稱、描述、圖示，加上取得規則與上下架時間。
- **發放與撤銷**：每次發放、撤銷都留紀錄（對象、徽章、原因、觸發的紀錄、時間）。
- **管理介面**：待討論。若後端使用 Supabase，可直接在其管理介面編輯徽章資料表，可能不需另做後台。

## 功能需求（FR）

| 編號 | 需求 | 範圍 |
| --- | --- | --- |
| FR-BADGE-01 | 徽章列表依類型分類，已取得與未取得分開顯示 | MVP |
| FR-BADGE-02 | 依名稱搜尋徽章 | MVP |
| FR-BADGE-03 | 說明卡：介紹、取得條件、目前進度，已取得的加上獲得時間 | MVP |
| FR-BADGE-04 | 每筆紀錄計算完成（含重算）後判斷並發放；支援次數累積與連續達成 | MVP |
| FR-BADGE-05 | 取得時在結果畫面播放動畫，並發 App 內通知 | MVP |
| FR-BADGE-06 | 發放與撤銷都寫入紀錄 | MVP |
| FR-BADGE-07 | 期間限定徽章，到期自動上下架 | 後續 |
| FR-BADGE-08 | 徽章管理：新增、編輯、刪除、上下架（介面待討論） | 後續 |

## 非功能需求（NFR）

| 編號 | 類別 | 需求 |
| --- | --- | --- |
| NFR-BADGE-01 | 效能 | 紀錄計算完成後 2 秒內完成徽章判斷 |
| NFR-BADGE-02 | 正確性 | 同一徽章不重複發放（資料庫唯一鍵保證） |
| NFR-BADGE-03 | 效能 | 徽章圖示每個不超過 50 KB，列表延遲載入 |

**引用的共用非功能需求**（完整內容見 [shared/nfr-common.md](../shared/nfr-common.md)）

| 編號 | 項目 | 本頁補充 |
| --- | --- | --- |
| NFR-COM-01 | 全站 HTTPS | |
| NFR-COM-02 | 只能存取自己的資料 | |
| NFR-COM-04 | 瀏覽器支援 | |
| NFR-COM-05 | 手機版面 | |
| NFR-COM-06 | 無障礙（WCAG 2.1 AA） | |
| NFR-COM-07 | 減少動態 | 獲得動畫；驗收見 AC-BADGE-07 |
| NFR-COM-08 | 載入與錯誤提示 | |
| NFR-COM-09 | 載入速度 | 判斷時間見 NFR-BADGE-01 |
| NFR-COM-11 | 繁體中文介面 | |

## 驗收條件（AC）

| 編號 | 需求 | 前提 | 操作 | 預期結果 |
| --- | --- | --- | --- | --- |
| AC-BADGE-01 | FR-BADGE-04、05 | 累計跑步 98 公里，尚未取得「跑步 100 公里」 | 新增一筆 3 公里的跑步 | 結果畫面播放取得動畫；徽章列表移到已取得並顯示獲得時間 |
| AC-BADGE-02 | FR-BADGE-05 | 兩個徽章都只差一點就達成 | 新增一筆同時達成兩者的紀錄 | 動畫依序顯示兩個徽章 |
| AC-BADGE-03 | NFR-BADGE-02 | 已取得「跑步 100 公里」 | 再新增一筆跑步 | 不重複發放、不播動畫 |
| AC-BADGE-04 | FR-BADGE-03 | 累計跑步 98 公里 | 開啟「跑步 100 公里」說明卡 | 顯示「98 / 100 公里」進度 |
| AC-BADGE-05 | FR-BADGE-04 | 累計跑步 98 公里，其中一筆 5 公里 | 隱藏那筆 5 公里的紀錄 | 進度變為「93 / 100 公里」 |
| AC-BADGE-06 | FR-BADGE-02 | 在徽章列表 | 搜尋「跑步」 | 只顯示名稱含「跑步」的徽章 |
| AC-BADGE-07 | NFR-COM-07 | 系統已開啟「減少動態」 | 取得新徽章 | 以淡入顯示，不播放動畫 |

## 元件

| 元件 | 類型 | 用途 |
| --- | --- | --- |
| BadgeListPage | 頁面 | 徽章列表 |
| BadgeCategoryTabs | 區塊 | 依類型切換 |
| BadgeSearchInput | 區塊 | 搜尋徽章 |
| BadgeGrid / BadgeCard | 區塊 | 徽章格狀排列與單一徽章 |
| BadgeDetailModal | 區塊 | 說明卡 |
| BadgeProgressBar | 共用 | 進度條 |
| BadgeEarnedOverlay | 區塊 | 結果畫面的獲得動畫 |
| useBadges | Hook | 徽章列表、進度與搜尋 |
| badgeEvaluator | 後端模組 | 依規則判斷發放與撤銷 |

## 資料模型

**Badge**（徽章定義）

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| id | string（UUID） | |
| name / description | string | |
| iconUrl | string | |
| category | enum：count / streak / limited | 次數累積、連續達成、期間限定 |
| rule | object（JSON） | { metric: activity_count / distance / duration / kcal / active_weeks; threshold; activityType?: walk / run / ride } |
| startsAt / endsAt | number \| null | 期間限定用，到期自動上下架 |
| status | enum：draft / active / archived | |
| createdAt / updatedAt | number（epoch ms） | |

**UserBadge**（使用者徽章與進度）

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| userId + badgeId | string + string | 複合主鍵 |
| progress | number | 目前進度，給說明卡顯示 |
| grantedAt | number \| null | 未取得為 null |
| revokedAt | number \| null | |

**BadgeGrantLog**（發放與撤銷紀錄）：id、userId、badgeId、action（grant / revoke）、reason、activityId（觸發的紀錄，可為 null）、at。

## MVP 範圍

| MVP | 後續版本 |
| --- | --- |
| 徽章列表、說明卡、獲得動畫、次數累積與連續達成規則 | 期間限定徽章、管理後台（待討論，可能改用 Supabase） |

## 待討論

- 徽章管理後台：是否直接用 Supabase 的管理介面，或另做後台。
- 紀錄編修或刪除後不再符合條件時，已取得的徽章是否收回。
