---
id: member
title: 01 會員（模組概述、資料模型、參數）
module: member
covers: [User, UserSession]
depends_on: [../shared/data-conventions.md]
status: draft
---

# 01 會員

所有紀錄都綁在會員帳號下，換裝置也看得到。MVP 提供信箱註冊登入，第三方登入放後續版本。

## 子頁

- [註冊與登入](auth.md)
- [個人資料與偏好](profile.md)
- [帳號管理](account.md)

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
| dailyGoalMinutes | number（整數）或 null | 每日運動目標分鐘數，5–180，5 的倍數；預設 null（未設定）。第二階段為了隔天生效（FR-COIN-23），另需保存明天起的目標、生效日期，以及是否已用過第一次設定 |
| createdAt           | number（epoch ms）      |                               |
| deletionRequestedAt | number \| null          | 待刪除期起點，30 天後永久刪除 |

**UserSession**（登入裝置）：id、userId、deviceLabel、createdAt、lastSeenAt、expiresAt、revokedAt。


後端採用 Supabase 時，email、emailVerifiedAt、passwordHash 存在 Supabase Auth 的 `auth.users`，UserSession 由 Supabase Auth 的 session 管理，不另建表；其餘欄位存在 `profiles` 資料表。

## 參數

| 參數               | 暫定值  |
| ------------------ | ------- |
| 登入有效期         | 30 天   |
| 忘記密碼驗證碼有效期 | 30 分鐘 |
| 忘記密碼驗證碼輸錯上限 | 3 次 |
| 忘記密碼驗證碼重新發送間隔 | 60 秒 |
| 帳號待刪除期       | 30 天   |

## MVP 範圍

| MVP                                                | 後續版本                               |
| -------------------------------------------------- | -------------------------------------- |
| 信箱註冊登入、忘記密碼、個人資料、偏好、刪除帳號 | Google／Apple 登入、裝置管理、資料匯出 |
