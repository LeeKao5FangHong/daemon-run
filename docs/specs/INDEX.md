---
id: index
title: 規格索引
module: index
covers: []
depends_on: []
status: draft
---

# 規格索引

先讀這份，再只打開與任務相關的檔案。路徑相對於 `docs/specs/`。要找特定需求，直接用編號搜尋（例如 `FR-KCAL-03`）。

## 總覽

| 檔案                             | 涵蓋內容                                       | 編號範圍 | 相依 | 何時讀                       |
| -------------------------------- | ---------------------------------------------- | -------- | ---- | ---------------------------- |
| [00-overview.md](00-overview.md) | 產品目標、設計原則、範圍表、MVP 總表、開發順序 | —        | —    | 第一次接觸專案、排優先順序時 |

## 01 會員

| 檔案                                         | 涵蓋內容                                                  | 編號範圍                                        | 相依                                   | 何時讀               |
| -------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------- | -------------------------------------- | -------------------- |
| [01-member/README.md](01-member/README.md)   | 模組概述、User、UserSession、DailyGoalChange、WeeklyGoalChange、LegalDocument、UserConsent、參數、MVP  | —                                               | shared/data-conventions                | 做任何會員功能前     |
| [01-member/auth.md](01-member/auth.md)       | 註冊、登入、Google 登入、信箱驗證、忘記密碼、機器人驗證、寄信額度、註冊時的條款勾選               | FR-AUTH-01..23、NFR-AUTH-01..07、AC-AUTH-01..31 | 01-member/README、consent                       | 做註冊、登入、驗證信 |
| [01-member/profile.md](01-member/profile.md) | 個人資料、體重、時區、單位、預設活動、每日目標、每週目標、GPS 開關  | FR-PROF-01..10、NFR-PROF-01、AC-PROF-01..16     | 01-member/README、consent、02-activity/calories | 做個人資料或偏好設定 |
| [01-member/account.md](01-member/account.md) | 修改密碼、刪除帳號（30 天待刪除期）、資料匯出（第二階段） | FR-ACC-01..14、NFR-ACC-01..07、AC-ACC-01..25    | 01-member/README                       | 做帳號設定           |
| [01-member/consent.md](01-member/consent.md) | 隱私權政策、服務條款、定位資料說明：公開網頁、版本、同意紀錄、既有帳號補同意 | FR-CONS-01..10、NFR-CONS-01..03、AC-CONS-01..13 | 01-member/README、auth、profile、02-activity/recording | 改條款、做同意流程、新增外部服務 |

## 02 運動紀錄

| 檔案                                                 | 涵蓋內容                                                                                               | 編號範圍                                        | 相依                                           | 何時讀                 |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------- | ---------------------------------------------- | ---------------------- |
| [02-activity/README.md](02-activity/README.md)       | Activity、TrackPoint、Segment、EffortSnapshot、Tag、ActivityTag、參數、預設標題、MVP、待討論           | —                                               | shared/data-conventions、shared/import-mapping | 做任何紀錄、計算功能前 |
| [02-activity/recording.md](02-activity/recording.md) | 手動輸入、GPX 匯入、標題、心情、標籤、GPS 即時紀錄、暫停、訊號中斷、閒置偵測、上傳與手機暫存、結果畫面、定位資料同意 | FR-REC-01..27、NFR-REC-01..06、AC-REC-01..38    | 02-activity/README、calories、effort、01-member/consent           | 做紀錄流程或匯入       |
| [02-activity/calories.md](02-activity/calories.md)   | 熱量計算、MET 表、訊號中斷區段                                                                         | FR-KCAL-01..08、NFR-KCAL-01..03、AC-KCAL-01..09 | 02-activity/README                             | 做熱量計算或顯示       |
| [02-activity/effort.md](02-activity/effort.md)       | 努力值（只在後台）、係數、每日軟上限                                                                   | FR-EFF-01..07、NFR-EFF-01..03、AC-EFF-01..07    | 02-activity/README                             | 做後台計算             |

## 03 紀錄查閱

| 檔案                                                   | 涵蓋內容                                                                   | 編號範圍                                                                      | 相依                                                        | 何時讀           |
| ------------------------------------------------------ | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------- | ---------------- |
| [03-record-view/README.md](03-record-view/README.md)   | 模組概述、DailySummary、參數、MVP                                          | —                                                                             | 02-activity/README                                          | 做任何查閱功能前 |
| [03-record-view/history.md](03-record-view/history.md) | 歷史列表、搜尋、篩選（類型、標籤、心情、距離、日期）、排序、月曆、紀錄詳情 | FR-HIST-01..17、FR-DTL-01..06、NFR-HIST-01..02、AC-HIST-01..17、AC-DTL-01..05 | 03-record-view/README、02-activity/calories、04-record-edit | 做列表或詳情頁   |
| [03-record-view/trends.md](03-record-view/trends.md)   | 週、月、年趨勢、個人紀錄                                                   | FR-TRD-01..08、NFR-TRD-01..03、AC-TRD-01..12                       | 03-record-view/README                                       | 做趨勢圖表       |
| [03-record-view/home.md](03-record-view/home.md)       | 首頁：招呼語、今日運動、本週運動進度、開始運動、功能捷徑 | FR-HOME-01..07、AC-HOME-01..08 | 01-member/profile、06-badge | 做首頁 |

## 04 紀錄編修

| 檔案                                                           | 涵蓋內容                                                                                                                                       | 編號範圍                                        | 相依                                           | 何時讀       |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ---------------------------------------------- | ------------ |
| [04-record-edit/record-edit.md](04-record-edit/record-edit.md) | 編輯欄位、重算、標題心情標籤、刪除標籤、隱藏、最近刪除（搜尋、篩選、排序）與還原、批次刪除與還原、裁切（後續）、入口引導（後續）、ActivityEdit | FR-EDIT-01..18、NFR-EDIT-01..04、AC-EDIT-01..24 | 02-activity/README、calories、effort、06-badge | 做編修、重算 |

## 05 通知

| 檔案                                                               | 涵蓋內容                                                           | 編號範圍                                        | 相依             | 何時讀         |
| ------------------------------------------------------------------ | ------------------------------------------------------------------ | ----------------------------------------------- | ---------------- | -------------- |
| [05-notification/notification.md](05-notification/notification.md) | 通知類型、通知中心、信箱、帳號安全通知、購買鹹酥雞通知、勿擾時段、每週摘要、Notification、NotificationPref、KnownDevice | FR-NOTI-01..12、NFR-NOTI-01..05、AC-NOTI-01..18 | 01-member/README | 做通知或通知信 |

## 06 徽章

| 檔案                                   | 涵蓋內容                                                                                                  | 編號範圍                                           | 相依                                | 何時讀 |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ----------------------------------- | ------ |
| [06-badge/badge.md](06-badge/badge.md) | 徽章列表（分區、篩選、收集進度、圖鑑與清單）、說明卡、取得規則、獲得動畫、Badge、UserBadge、BadgeGrantLog | FR-BADGE-01..10、NFR-BADGE-01..03、AC-BADGE-01..15 | 02-activity/README、05-notification | 做徽章 |

## 07 角色系統（第二階段）

| 檔案                                                   | 涵蓋內容                                                                                                              | 編號範圍                                              | 相依                                  | 何時讀                       |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------- | ---------------------------- |
| [07-character/README.md](07-character/README.md)       | 模組概述、造型、配件、錢包、流水、訂單資料模型、初始物品、參數、待討論                                                | —                                                     | 01-member/README、shared/data-conventions | 做任何角色或商店功能前   |
| [07-character/character.md](07-character/character.md) | 我的角色、換顏色、四類配件、造型套用範圍與動畫                                                                        | FR-CHAR-01..15、NFR-CHAR-01..03、AC-CHAR-01..14       | 07-character/README、06-badge         | 做我的角色、衣櫃、吉祥物畫面 |
| [07-character/shop.md](07-character/shop.md)           | 商店、購買服飾、購買鹹酥雞、兩種幣的交易規則                                                                          | FR-SHOP-01..18、NFR-SHOP-01..05、AC-SHOP-01..21       | 07-character/README、character、coins | 做商店、餘額、金流           |
| [07-character/coins.md](07-character/coins.md)         | 荷包蛋取得規則（運動獎勵、目標獎勵、每週目標獎勵）、每日目標生效時間、鹹酥雞兌換、道具取得方式與價格、活動款、CoinGrant            | FR-COIN-01..29、NFR-COIN-01..04、AC-COIN-01..58       | 07-character/README、01-member/profile | 做荷包蛋、兌換、道具價格與條件 |

## 08 聲音

| 檔案                                   | 涵蓋內容                                                             | 編號範圍                                     | 相依                                                                                   | 何時讀                 |
| -------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------- | ---------------------- |
| [08-sound/sound.md](08-sound/sound.md) | 背景音樂（登入、運動、商店）、音效（按鈕、錯誤、徽章）、開關與預設值 | FR-SND-01..12、NFR-SND-01..05、AC-SND-01..22 | 01-member/profile、01-member/auth、02-activity/recording、06-badge、07-character/shop | 做背景音樂、音效或開關 |

## 09 好友系統

| 檔案                                   | 涵蓋內容                                                                                       | 編號範圍                                          | 相依                                                                  | 何時讀                          |
| -------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------- |
| [09-friend/friend.md](09-friend/friend.md) | 邀請碼加好友、好友卡片與備註、移除與黑名單、個人展示編輯、催運動與提示小窗、隱私規則 | FR-FRND-01..22、NFR-FRND-01..05、AC-FRND-01..24 | 01-member、05-notification、06-badge、07-character | 做好友、黑名單、催運動、個人展示時 |

## 99 共用

| 檔案                                                     | 涵蓋內容                   | 編號範圍       | 相依               | 何時讀                      |
| -------------------------------------------------------- | -------------------------- | -------------- | ------------------ | --------------------------- |
| [shared/README.md](shared/README.md)                     | 共用檔案目錄               | —              | —                  | 找共用規範時                |
| [shared/nfr-common.md](shared/nfr-common.md)             | 共用非功能需求與功能頁對照 | NFR-COM-01..13 | —                  | 功能頁引用 NFR-COM-xx 時    |
| [shared/glossary.md](shared/glossary.md)                 | 詞彙表                     | —              | —                  | 不確定名詞或程式名稱時      |
| [shared/data-conventions.md](shared/data-conventions.md) | 單位、實體關聯、ParamSet   | —              | —                  | 設計資料表、API、計算邏輯時 |
| [shared/api-errors.md](shared/api-errors.md)             | API 錯誤代碼               | —              | shared/nfr-common  | 做 API 或處理錯誤訊息時     |
| [shared/import-mapping.md](shared/import-mapping.md)     | 各來源欄位對應             | —              | 02-activity/README | 做 GPS 或檔案匯入時         |
| [shared/open-questions.md](shared/open-questions.md)     | 跨模組待討論               | —              | —                  | 規劃或碰到未定事項時        |
