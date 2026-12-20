## 涵蓋的規格

- `docs/specs/05-notification/notification.md`：FR-NOTI-06（每週摘要信與一鍵退訂）、FR-NOTI-07（App 內每週摘要）、NFR-NOTI-01（每週摘要在排程時間後 1 小時內寄完）、NFR-NOTI-04；AC-NOTI-04、06、07、13..16；「每週摘要」一節（本分支同一個 PR 修改規格）
- `docs/specs/shared/nfr-common.md`：NFR-COM-10（發送時間依使用者時區）、NFR-COM-11（含通知信範本）

## Why

#40 的第二部分。通知類型表的「每週摘要」（每週一早上，上週有運動才發）目前沒有任何地方產生：沒有排程、沒有摘要內容，也沒有信中退訂連結需要的結果頁（UnsubscribeResultPage）。第一部分（PR #185、change `40-email-notifications`）已經做好寄信模組與 React Email 範本。

## What Changes

- 規格：`notification.md` 新增「每週摘要」一節（時間、內容、App 內與信箱、一鍵退訂）與 AC-NOTI-13..16。內容照設計稿 27-04d，使用者 2026-12-20 決定：新個人紀錄與連續運動兩個亮點都做；和前一週比只寫進步的部分；退訂 token 照規格字面用 HMAC 簽章並記錄用過的 nonce。
- 排程：pg_cron 每 15 分鐘經 pg_net 呼叫 api 函式 `POST /api/v1/internal/weekly-summary`（帶 `CRON_SECRET`）。替使用者時區已過週一 07:00 的使用者產生上週摘要，再寄出到期的摘要信；勿擾時段沿用 `createNotification` 的延後時間。
- 資料：新 migration 建立 `internal.weekly_summaries`（每人每週一筆、寄信狀態）、`internal.used_unsubscribe_tokens`，以及摘要統計、待處理名單、退訂等資料庫函式（只給 service role）。
- 信件：`WeeklySummaryEmail` 範本，頁尾附一鍵取消訂閱與管理通知設定。
- 退訂：`POST /api/v1/notifications/unsubscribe`（免登入）與前端 `/unsubscribe` 結果頁（處理中、已退訂、連結已失效，照 27-05a／b／c）。

## Non-Goals

- 運動提醒、本週目標提醒（FR-NOTI-08，後續）
- RFC 8058 的 `List-Unsubscribe` 一鍵退訂標頭（需要 api 直接接受 POST 退訂；寄送量很小，先不做）
- 每週摘要的寄送紀錄畫面

## Capabilities

### New Capabilities

- `weekly-summary-notification`: 每週摘要的產生時間、內容、管道與一鍵退訂

### Modified Capabilities

無。

## Impact

跨模組影響：

- 通知：沿用 `createNotification`（新增回傳管道與排定時間的 `createNotificationDetailed`）；通知設定頁不變，退訂後每週摘要的信箱開關顯示為關閉
- 紀錄查閱：摘要的個人紀錄與連續週數沿用趨勢頁的定義；連續週數用 #169 的新定義（一週運動天數達到當週的每週目標），#169 合併後趨勢頁也會改成同一套
- 會員、運動紀錄、紀錄編修、徽章：無

影響的程式：

- 後端：`supabase/functions/_shared/`（摘要文字、範本、退訂 token）、`api/services/weeklySummary.ts`、`api/routes/internal.ts`、`api/routes/notifications.ts`、`api/deps.ts`（`CRON_SECRET`、`UNSUBSCRIBE_SECRET`）、`_shared/notify.ts`
- 資料：新 migration（資料表、函式、pg_net、cron 排程）
- 前端：`/unsubscribe` 路由與 `UnsubscribeResultPage`、`notifyApi.unsubscribe`、錯誤代碼 `unsubscribe_link_invalid`
- 設定：Edge Function secret `CRON_SECRET`、`UNSUBSCRIBE_SECRET`；Vault secret `weekly_summary_url`、`cron_secret`

## Open questions

1. 部署：兩個 Edge Function secret 與兩個 Vault secret 由誰、怎麼設定（和第一部分的 `RESEND_API_KEY`、`APP_URL` 一起和 boolenboom 確認）
2. 退訂結果頁的手機版頁首在設計稿上有山景，這版先用和電腦版相同的白色品牌列
