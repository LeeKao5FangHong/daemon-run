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
| passwordHash        | string                  | 加鹽雜湊                      |
| name                | string                  | 姓名，註冊第一步填寫；是否必填、能否修改待討論 |
| nickname            | string                  |                               |
| gender              | enum：male / female / undisclosed | 註冊時必填 |
| heightCm            | number                  | 註冊時必填，100–250           |
| weightKg            | number                  | 估算熱量用，註冊時必填，20–200 |
| timezone            | string（IANA）          | 例如 Asia/Taipei              |
| unitSystem          | enum：metric / imperial | 只影響顯示                    |
| defaultActivityType | enum：walk / run / ride |                               |
| weeklyGoalCount     | number（整數）          | 每週至少運動次數，預設 3      |
| createdAt           | number（epoch ms）      |                               |
| deletionRequestedAt | number \| null          | 待刪除期起點，30 天後永久刪除 |

**UserSession**（登入裝置）：id、userId、deviceLabel、createdAt、lastSeenAt、expiresAt、revokedAt。

## 參數

| 參數               | 暫定值  |
| ------------------ | ------- |
| 登入有效期         | 30 天   |
| 忘記密碼驗證碼有效期 | 30 分鐘 |
| 忘記密碼驗證碼輸錯上限 | 3 次 |
| 帳號待刪除期       | 30 天   |

## MVP 範圍

| MVP                                                | 後續版本                               |
| -------------------------------------------------- | -------------------------------------- |
| 信箱註冊登入、忘記密碼、個人資料、偏好、刪除帳號 | Google／Apple 登入、裝置管理、資料匯出 |
