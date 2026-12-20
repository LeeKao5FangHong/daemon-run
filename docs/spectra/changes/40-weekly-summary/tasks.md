## 1. 規格

- [x] 1.1 規格：`docs/specs/05-notification/notification.md` 新增「每週摘要」一節（時間、內容、App 內與信箱、一鍵退訂）與 AC-NOTI-13..16；同步 `covers`、`INDEX.md`。驗證：`spectra validate 40-weekly-summary` 通過、編號連續

## 2. 資料庫與排程

- [x] 2.1 migration（設計：每人每週一筆 `internal.weekly_summaries`；摘要內容；退訂 token）：資料表 `internal.weekly_summaries`、`internal.used_unsubscribe_tokens` 與六個資料庫函式，只給 service role。驗證：本機暫時資料庫套用後，統計（次數、距離、隱藏與下週的紀錄不算、個人紀錄、目標改變後的連續週數）、到期名單（時區、週一 07:00 前後）、重複產生、寄信狀態、退訂（第二次回傳 null、保留其他設定、沒有設定時寫預設勿擾時段）都符合預期；authenticated 無法呼叫
- [x] 2.2 排程（設計：pg_cron 每 15 分鐘經 pg_net 呼叫 api 函式）：pg_net、`internal.request_weekly_summary`（讀 Vault，缺設定時不呼叫）與 cron 工作。驗證：審閱；部署後在 dev 專案確認 `cron.job_run_details` [after: 2.1]

## 3. api

- [x] 3.1 摘要文字與範本（需求：Weekly summary content is positive and follows the design）：`weeklySummaryContent`、`WeeklySummaryEmail`（照 27-04d）、`renderWeeklySummaryEmail`。驗證：單元測試涵蓋設計稿的例子、各種個人紀錄、只寫進步、連續 1 週不列、信中連結
- [x] 3.2 退訂 token（設計：退訂 token：HMAC 簽章＋用過的 nonce）：`signUnsubscribeToken`、`verifyUnsubscribeToken`。驗證：單元測試涵蓋過期、換金鑰、竄改內容、格式錯誤
- [x] 3.3 產生與寄送（需求：Weekly summary is sent on Monday morning when the user worked out last week）：`runWeeklySummary`、`POST /internal/weekly-summary`（比對 `CRON_SECRET`）、`createNotificationDetailed`、`ApiDeps` 的 `cronSecret`、`unsubscribeSecret`。驗證：單元測試涵蓋寄信時間跟著勿擾時段、信箱關閉時不排寄信、沒運動不發、寄信失敗累計、缺設定不寄 [after: 2.1, 3.1, 3.2]
- [x] 3.4 退訂端點（需求：One-click unsubscribe works once without signing in）：`POST /notifications/unsubscribe`、錯誤代碼 `unsubscribe_link_invalid`。驗證：單元測試涵蓋有效、用過、過期、簽章不符；OpenAPI 路由表更新 [after: 2.1, 3.2]
- [x] 3.5 test:db：`supabase/tests/weeklySummary.test.ts` 涵蓋 AC-NOTI-04、06、07、13..16。驗證：待 5.2 在驗證用專案執行 [after: 3.3, 3.4]

## 4. 前端

- [x] 4.1 `UnsubscribeResultPage`（27-05a／b／c）與 `/unsubscribe` 路由、`notifyApi.unsubscribe`。驗證：測試名稱以 `AC-NOTI-06`、`NFR-NOTI-04` 開頭；StrictMode 只送一次、沒有 token 不送 [after: 3.4]

## 5. 收尾

- [x] 5.1 文件：`supabase/README.md` 補上每週摘要排程與四個 secret 的設定方式。驗證：內容審閱
- [ ] 5.2 驗收：`npm run lint`、`format:check`、`typecheck`、`build`、`test` 通過，`npm run test:db` 在驗證用專案通過。驗證：貼出各指令結果 [after: 3.5, 4.1, 5.1]
