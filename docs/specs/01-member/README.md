---
id: member
title: 01 會員（模組概述、資料模型、參數）
module: member
covers: [User, UserSession, DailyGoalChange, WeeklyGoalChange, LegalDocument, UserConsent]
depends_on: [../shared/data-conventions.md]
status: draft
---

# 01 會員

所有紀錄都綁在會員帳號下，換裝置也看得到。MVP 提供信箱註冊登入與 Google 登入，Apple 登入放後續版本。

## 子頁

- [註冊與登入](auth.md)
- [個人資料與偏好](profile.md)
- [帳號管理](account.md)
- [條款與同意](consent.md)

## 資料模型

**User**（會員）

| 欄位                | 型別                    | 說明                          |
| ------------------- | ----------------------- | ----------------------------- |
| id                  | string（UUID）          |                               |
| email               | string                  | 唯一，小寫儲存                |
| emailVerifiedAt     | number \| null          | 註冊第一步後須點驗證連結；未驗證無法進入建立角色 |
| passwordHash        | string                  | 加鹽雜湊；由 Supabase Auth 管理，不另建欄位 |
| nickname            | string                  | 暱稱，註冊第一步填寫                |
| gender              | enum：male / female / undisclosed | 註冊時必填 |
| heightCm            | number                  | 註冊時必填，100–250           |
| weightKg            | number                  | 估算熱量用，註冊時必填，20–200 |
| timezone            | string（IANA）          | 例如 Asia/Taipei              |
| unitSystem          | enum：metric / imperial | 只影響顯示                    |
| defaultActivityType | enum：walk / run / ride | 預設 walk；註冊流程不填 |
| dailyGoalMinutes | number（整數）或 null | 今天生效的每日運動目標分鐘數，5–180，5 的倍數；預設 null（未設定）。修改另記 DailyGoalChange |
| weeklyGoalCount | number（整數） | 本週生效的每週目標天數，1–7；預設 1。修改另記 WeeklyGoalChange |
| createdAt           | number（epoch ms）      |                               |
| deletionRequestedAt | number \| null          | 待刪除期起點，30 天後永久刪除 |

**UserSession**（登入裝置）：id、userId、deviceLabel、createdAt、lastSeenAt、expiresAt、revokedAt。

**DailyGoalChange**（每日目標變更紀錄）：id、userId、dailyGoalMinutes（null 表示取消）、effectiveFrom（生效日，使用者時區的日期 YYYY-MM-DD）、createdAt。帳號沒有任何一筆時，第一次設定的 effectiveFrom 為當天；之後的修改與取消為明天。某一天的每日目標取 effectiveFrom 不晚於該天的最新一筆；沒有任何一筆時為未設定。

**WeeklyGoalChange**（每週目標變更紀錄）：id、userId、weeklyGoalCount、effectiveFrom（生效週的週一，使用者時區的日期 YYYY-MM-DD）、createdAt。帳號沒有任何一筆時（仍是預設 1），第一次修改的 effectiveFrom 為本週一；之後的修改為下週一。判斷某一週時，取 effectiveFrom 不晚於該週週一的最新一筆；沒有任何一筆時用預設值 1（FR-TRD-06）。

**LegalDocument**（條款的一個版本，存成 repo 裡的檔案，不存資料庫；規則見 [條款與同意](consent.md)）

| 欄位            | 型別                                | 說明                                             |
| --------------- | ----------------------------------- | ------------------------------------------------ |
| document        | enum：privacy / terms / location    | 隱私權政策、服務條款、定位資料說明               |
| version         | string（YYYY-MM-DD）                | 生效日，與檔名的日期相同；同一份文件內不重複     |
| summary         | string                              | 這一版的變更摘要                                 |
| requiresConsent | boolean                             | 曾同意舊版的帳號是否需要重新同意；第一版一律為 true |
| body            | string（Markdown）                  | 正文，只用標題、段落、清單與連結                 |

**UserConsent**（同意紀錄）

| 欄位     | 型別                             | 說明                                       |
| -------- | -------------------------------- | ------------------------------------------ |
| id       | string（UUID）                   |                                            |
| userId   | string                           |                                            |
| document | enum：privacy / terms / location |                                            |
| version  | string（YYYY-MM-DD）             | 同意當下的目前版本                         |
| agreedAt | number（epoch ms）               | 由後端產生                                 |

（userId, document, version）不重複。只新增、不修改；隨帳號永久刪除（暫定）。

兩種目標變更紀錄在生效前再修改時，以最後一筆為準。effectiveFrom 在未來的那一筆就是設定頁顯示的待生效新值（FR-PROF-08）。


用 Google 建立的帳號沒有密碼（passwordHash 為空），直到使用者用忘記密碼設定；Google 的身分存在 Supabase Auth 的 identities，不另建欄位。

後端採用 Supabase 時，email、emailVerifiedAt、passwordHash 存在 Supabase Auth 的 `auth.users`，UserSession 由 Supabase Auth 的 session 管理，不另建表；其餘欄位存在 `profiles` 資料表。

## 參數

| 參數               | 暫定值  |
| ------------------ | ------- |
| 登入有效期         | 30 天   |
| 忘記密碼驗證碼有效期 | 30 分鐘 |
| 忘記密碼驗證碼輸錯上限 | 3 次 |
| 忘記密碼驗證碼重新發送間隔 | 60 秒 |
| 帳號待刪除期       | 30 天   |
| 每週目標範圍與預設 | 1–7 天，預設 1 |

## MVP 範圍

| MVP                                                | 後續版本                               |
| -------------------------------------------------- | -------------------------------------- |
| 信箱註冊登入、Google 登入、忘記密碼、個人資料、偏好、刪除帳號、條款與同意 | Apple 登入、裝置管理、資料匯出 |
