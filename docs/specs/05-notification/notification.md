---
id: notification
title: 05 通知
module: notification
covers:
  [
    FR-NOTI-01..09,
    NFR-NOTI-01..05,
    AC-NOTI-01..08,
    Notification,
    NotificationPref,
  ]
depends_on: [../01-member/README.md, ../shared/nfr-common.md]
status: draft
---

# 05 通知

通知只在對使用者有幫助時發送，用語正面，不催促、不譴責沒運動。管道只有 App 內通知中心與 Email，不做推播。每種通知都能個別關閉，帳號安全類除外。

## 通知類型

| 類型         | 觸發時機                                    | 預設         | 管道          |
| ------------ | ------------------------------------------- | ------------ | ------------- |
| 閒置詢問     | 紀錄中連續閒置 30 分鐘                      | 開           | App 內        |
| 自動結束     | 連續閒置 60 分鐘、紀錄已自動結束            | 開           | App 內        |
| 運動提醒     | 使用者設定的星期與時間                      | 關           | App 內、Email |
| 本週目標提醒 | 週末前仍差 1 次達成每週 N 次                | 關           | App 內、Email |
| 每週摘要     | 每週一早上，上週有運動才發                  | 開           | App 內、Email |
| 個人紀錄     | 紀錄結束後破了個人紀錄                      | 開           | App 內        |
| 循序漸進提醒 | 當週努力值（後台）比過去四週平均多 50% 以上 | 開           | App 內        |
| 獲得徽章     | 紀錄計算後符合徽章取得條件                  | 開           | App 內        |
| 帳號安全     | 新裝置登入、密碼或 Email 變更、帳號待刪除   | 開（不可關） | Email         |

## 管道

- **App 內通知中心**：所有通知都留一份，有未讀標記，保留 90 天。點擊後帶到對應頁面，例如個人紀錄帶到該筆詳情。
- **Email**：需先驗證 Email；每封信附一鍵取消訂閱（帳號安全類除外）。

## 通知設定

- 每種類型個別開關，並可選管道。
- **勿擾時段**：預設 22:00–08:00，期間的提醒類通知延後到時段結束；閒置詢問與自動結束不受限，因為這時使用者正在紀錄。
- 發送時間以使用者時區為準。
- 同一類型 24 小時內最多一則（閒置詢問、帳號安全除外）。

## 功能需求（FR）

| 編號       | 需求                                                             | 範圍 |
| ---------- | ---------------------------------------------------------------- | ---- |
| FR-NOTI-01 | 通知中心：新到舊列出通知，未讀標記，導覽列鈴鐺顯示未讀數         | MVP  |
| FR-NOTI-02 | 點擊通知標為已讀並前往對應頁面                                   | MVP  |
| FR-NOTI-03 | 全部標為已讀                                                     | MVP  |
| FR-NOTI-04 | 通知設定：每種類型個別開關，並選擇 App 內、Email；帳號安全不可關 | MVP  |
| FR-NOTI-05 | 勿擾時段設定                                                     | MVP  |
| FR-NOTI-06 | Email：帳號安全、每週摘要；除帳號安全外皆附一鍵退訂              | MVP  |
| FR-NOTI-07 | App 內：個人紀錄、獲得徽章、每週摘要                             | MVP  |
| FR-NOTI-08 | 運動提醒、本週目標提醒、循序漸進提醒                             | 後續 |
| FR-NOTI-09 | 閒置詢問、自動結束（跟著 GPS 即時紀錄）                          | 後續 |

## 非功能需求（NFR）

| 編號        | 類別   | 需求                                                               |
| ----------- | ------ | ------------------------------------------------------------------ |
| NFR-NOTI-01 | 及時性 | 即時類 Email 在 5 分鐘內送達；每週摘要在排程時間後 1 小時內寄完    |
| NFR-NOTI-02 | 及時性 | 不做推播；未讀數在進入頁面、切回分頁時更新，停留時每 60 秒更新一次 |
| NFR-NOTI-03 | 送達率 | 寄信網域設定 SPF、DKIM、DMARC                                      |
| NFR-NOTI-04 | 安全   | 退訂連結免登入，帶有簽章的一次性 token                             |
| NFR-NOTI-05 | 儲存   | 通知保留 90 天後自動清除                                           |

**引用的共用非功能需求**（完整內容見 [shared/nfr-common.md](../shared/nfr-common.md)）

| 編號       | 項目                  | 本頁補充             |
| ---------- | --------------------- | -------------------- |
| NFR-COM-01 | 全站 HTTPS            |                      |
| NFR-COM-02 | 只能存取自己的資料    |                      |
| NFR-COM-04 | 瀏覽器支援            |                      |
| NFR-COM-05 | 手機版面              |                      |
| NFR-COM-06 | 無障礙（WCAG 2.1 AA） |                      |
| NFR-COM-08 | 載入與錯誤提示        |                      |
| NFR-COM-09 | 載入速度              |                      |
| NFR-COM-10 | 時區與單位顯示        | 發送時間依使用者時區 |
| NFR-COM-11 | 繁體中文介面          | 含 Email 範本        |

## 驗收條件（AC）

| 編號       | 需求                    | 前提                                     | 操作                     | 預期結果                                    |
| ---------- | ----------------------- | ---------------------------------------- | ------------------------ | ------------------------------------------- |
| AC-NOTI-01 | FR-NOTI-01、07          | 未讀數為 0                               | 新增一筆破個人紀錄的紀錄 | 通知中心多一則未讀，鈴鐺顯示 1              |
| AC-NOTI-02 | FR-NOTI-02              | 有一則未讀的個人紀錄通知                 | 點擊該通知               | 標為已讀，開啟那筆紀錄的詳情                |
| AC-NOTI-03 | FR-NOTI-03              | 有 3 則未讀                              | 按「全部標為已讀」       | 鈴鐺數字歸零                                |
| AC-NOTI-04 | FR-NOTI-04              | 每週摘要的 App 內與 Email 都開啟         | 關閉 Email，等到下週一   | 不寄信，App 內仍收到摘要                    |
| AC-NOTI-05 | FR-NOTI-04              | 在通知設定頁                             | 嘗試關閉帳號安全通知     | 開關固定為開，無法操作                      |
| AC-NOTI-06 | FR-NOTI-06、NFR-NOTI-04 | 收到每週摘要信，尚未登入                 | 點擊信中的退訂           | 顯示已退訂；設定中每週摘要的 Email 變為關閉 |
| AC-NOTI-07 | FR-NOTI-05              | 勿擾時段 22:00–08:00，每週摘要排在 07:00 | 等待發送                 | 摘要延到 08:00 發送                         |
| AC-NOTI-08 | NFR-NOTI-05             | 有一則 91 天前的通知                     | 開啟通知中心             | 不顯示該則通知                              |

## 元件

| 元件                                                                         | 類型       | 用途                  |
| ---------------------------------------------------------------------------- | ---------- | --------------------- |
| NotificationBell                                                             | 共用       | 導覽列鈴鐺與未讀數    |
| NotificationCenterPage                                                       | 頁面       | 通知中心              |
| NotificationList / NotificationItem                                          | 區塊       | 通知列表與單則通知    |
| MarkAllReadButton                                                            | 區塊       | 全部標為已讀          |
| NotificationSettingsPage                                                     | 頁面       | 通知設定              |
| NotificationTypeRow                                                          | 區塊       | 單一類型的開關與管道  |
| QuietHoursPicker                                                             | 區塊       | 勿擾時段              |
| UnsubscribeResultPage                                                        | 頁面       | 退訂結果              |
| VerifyEmail / ResetPasswordEmail / AccountSecurityEmail / WeeklySummaryEmail | Email 範本 | 可用 React Email 撰寫 |
| useNotifications / useUnreadCount                                            | Hook       | 通知列表與未讀數輪詢  |

## 資料模型

**Notification**

| 欄位                 | 型別                                                                                                                                          | 說明                                    |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| id                   | string（UUID）                                                                                                                                |                                         |
| userId               | string                                                                                                                                        |                                         |
| type                 | enum：idle_check / auto_ended / workout_reminder / weekly_goal / weekly_summary / personal_record / ramp_up / badge_earned / account_security | 對應「通知類型」                        |
| channels             | Array<in_app \| email>                                                                                                                        | 實際發送的管道                          |
| title / body         | string                                                                                                                                        |                                         |
| link                 | string \| null                                                                                                                                | 點擊後前往的頁面，例如某筆紀錄          |
| scheduledAt / sentAt | number \| null                                                                                                                                | 勿擾時段延後時 scheduledAt 比建立時間晚 |
| readAt               | number \| null                                                                                                                                |                                         |
| createdAt            | number（epoch ms）                                                                                                                            | 90 天後清除                             |

**NotificationPref**：userId、每種 type 的 { enabled, channels }、quietStart / quietEnd（HH:mm）、workoutReminders（Array<{ weekday, time }>）。

## 參數

| 參數             | 暫定值       |
| ---------------- | ------------ |
| 勿擾時段（預設） | 22:00–08:00  |
| 同類型頻率上限   | 24 小時 1 則 |
| 通知中心保留     | 90 天        |

## MVP 範圍

| MVP                                                          | 後續版本                         |
| ------------------------------------------------------------ | -------------------------------- |
| App 內通知中心、帳號安全 Email、個人紀錄、每週摘要、獲得徽章 | 運動提醒、本週目標、循序漸進提醒 |
