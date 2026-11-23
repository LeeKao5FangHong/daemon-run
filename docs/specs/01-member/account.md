---
id: member-account
title: 帳號管理
module: member
covers: [FR-ACC-01..06, NFR-ACC-01..04, AC-ACC-01..06]
depends_on: [README.md, ../shared/nfr-common.md]
status: draft
---

# 帳號管理

修改、刪除帳號都需要再次輸入密碼。資料模型見 [01 會員](README.md)。

- **修改 Email 與密碼**：需輸入目前密碼；修改後寄通知信到舊 Email。
- **匯出資料**：第二階段再做，與分享一起規劃。
- **刪除帳號**：需再次輸入密碼；進入 30 天待刪除期，期間登入即可取消，期滿後永久刪除所有紀錄與軌跡。
- **隱私**：MVP 沒有社群功能，紀錄只有本人看得到。軌跡含住家位置，之後若加分享，需先做「隱藏起訖點」。

## 功能需求（FR）

| 編號 | 需求 | 範圍 |
| --- | --- | --- |
| FR-ACC-01 | 修改 Email：輸入目前密碼與新 Email；新 Email 驗證後才生效，並寄通知到舊 Email | MVP |
| FR-ACC-02 | 修改密碼：輸入目前密碼、新密碼、確認密碼 | MVP |
| FR-ACC-03 | 刪除帳號：再次輸入密碼後進入 30 天待刪除期，並寄出通知信 | MVP |
| FR-ACC-04 | 待刪除期間登入可取消刪除 | MVP |
| FR-ACC-05 | 待刪除期滿後永久刪除帳號與所有紀錄、軌跡、快照、徽章、通知 | MVP |
| FR-ACC-06 | 匯出全部資料 | 第二階段 |

## 非功能需求（NFR）

| 編號 | 類別 | 需求 |
| --- | --- | --- |
| NFR-ACC-01 | 安全 | 修改 Email、密碼與刪除帳號都需重新輸入密碼 |
| NFR-ACC-02 | 安全 | 修改密碼後，其他裝置的登入全部失效 |
| NFR-ACC-03 | 隱私 | 期滿後 24 小時內完成刪除；備份保留不超過 30 天 |
| NFR-ACC-04 | 稽核 | Email 變更、密碼變更、刪除申請與取消都留下時間紀錄 |

**引用的共用非功能需求**（完整內容見 [shared/nfr-common.md](../shared/nfr-common.md)）

| 編號 | 項目 | 本頁補充 |
| --- | --- | --- |
| NFR-COM-01 | 全站 HTTPS | |
| NFR-COM-02 | 只能存取自己的資料 | |
| NFR-COM-03 | 個人資料保護 | 刪除時限見 NFR-ACC-03 |
| NFR-COM-04 | 瀏覽器支援 | |
| NFR-COM-05 | 手機版面 | |
| NFR-COM-06 | 無障礙（WCAG 2.1 AA） | |
| NFR-COM-08 | 載入與錯誤提示 | |
| NFR-COM-09 | 載入速度 | |
| NFR-COM-11 | 繁體中文介面 | |

## 驗收條件（AC）

| 編號 | 需求 | 前提 | 操作 | 預期結果 |
| --- | --- | --- | --- | --- |
| AC-ACC-01 | NFR-ACC-01 | 在修改密碼表單 | 目前密碼輸入錯誤後送出 | 顯示錯誤，密碼不變 |
| AC-ACC-02 | FR-ACC-01 | 已登入 | 輸入正確密碼與新 Email 後送出 | 新 Email 收到驗證信、舊 Email 收到通知；驗證前仍以舊 Email 登入，驗證後改用新 Email |
| AC-ACC-03 | FR-ACC-02、NFR-ACC-02 | 同一帳號在手機與電腦都已登入 | 在電腦修改密碼 | 手機下次操作時被導回登入頁 |
| AC-ACC-04 | FR-ACC-03 | 已登入 | 輸入密碼並確認刪除帳號 | 自動登出，顯示「帳號將於某月某日刪除」；信箱收到通知 |
| AC-ACC-05 | FR-ACC-04 | 帳號在待刪除期間 | 登入並按「取消刪除」 | 帳號恢復，所有紀錄照常可見 |
| AC-ACC-06 | FR-ACC-05 | 待刪除期已滿 | 以原帳密登入；再以同一 Email 註冊 | 無法登入；可重新註冊，新帳號沒有任何舊資料 |

## 元件

| 元件 | 類型 | 用途 |
| --- | --- | --- |
| AccountSettingsPage | 頁面 | 帳號設定入口 |
| ChangeEmailForm | 區塊 | 修改 Email |
| ChangePasswordForm | 區塊 | 修改密碼 |
| DeleteAccountDialog | 區塊 | 說明待刪除期並確認刪除 |
| ConfirmPasswordDialog | 共用 | 敏感操作前重新輸入密碼 |
| PendingDeletionNotice | 區塊 | 待刪除期間登入時的提示與取消按鈕 |
| useAccount | Hook | 修改 Email、密碼，申請與取消刪除 |
