## Why

涵蓋的規格（規格 PR #288，撰寫時尚未合併，假設照該 PR 通過）：

- `docs/specs/01-member/consent.md`：FR-CONS-01..10、NFR-CONS-01..03、AC-CONS-01..13
- `docs/specs/01-member/auth.md`：FR-AUTH-22、23、AC-AUTH-29..31（AC-AUTH-14、23 加上勾選條款的前提）
- `docs/specs/01-member/profile.md`：FR-PROF-09、10、AC-PROF-13..16
- `docs/specs/02-activity/recording.md`：FR-REC-26、27、AC-REC-33..38
- `docs/specs/shared/`：NFR-COM-03「外部服務」、`terms_outdated`

App 蒐集信箱、性別、身高、體重與含住家位置的軌跡，但沒有隱私權政策與服務條款，也沒有取得並記錄同意。需求來源為 GitHub issue #286。

## What Changes

- 新增隱私權政策、服務條款、定位資料說明三份文件的第一版正文；一版一個檔案，比照 migration，發布後不修改，並由 PR 檢查擋下。
- 新增公開網頁 `/privacy`、`/terms`、`/location-notice`，不用登入，可查看舊版。
- 新增同意紀錄資料表與 `POST /me/consents`；目前使用者的回應多一個 `pendingConsents`，列出需要同意的文件。
- 註冊第一步顯示條款連結；「建立角色」新增兩個必勾的勾選，信箱與 Google 註冊都適用。
- 既有帳號或條款重大改版時，進入 App 先顯示同意畫面；計時中不打斷。
- 第一次使用 GPS 前先取得定位資料同意，再由瀏覽器詢問權限；開始運動與設定的 GPS 開關共用。
- 設定的帳號設定與 GPS 開關旁新增重看條款的連結。

## Non-Goals (optional)

見 design.md 的 Goals / Non-Goals。

## Capabilities

### New Capabilities

- `legal-consent`: 三份條款的版本、公開網頁、同意紀錄、既有帳號與改版時的同意畫面，以及擋下修改已發布版本的檢查。

### Modified Capabilities

- `email-auth`: 註冊第一步顯示條款連結；建立角色要勾選兩份條款才能完成。
- `gps-live-recording`: 開始 GPS 紀錄前先取得定位資料同意；GPS 關閉時依設定詢問或直接只計時。
- `user-profile`: 設定的「運動時使用 GPS」與「詢問／一律不」；沒同意過定位資料說明時，打開前先取得同意。

## Impact

- 跨模組影響：
  - 會員：註冊、設定、登入狀態的回應 → 需處理（本 change）。
  - 運動紀錄：開始 GPS 紀錄 → 需處理（本 change），同意後才讀取定位，不同意時可只計時。
  - 紀錄查閱：路線地圖向 Esri 載入底圖 → 不需處理，只寫進隱私權政策。
  - 紀錄編修、通知、徽章：不需處理。
- 受影響的程式：src/legal/、src/types/legal.ts、src/types/api/consents.ts、src/types/api/auth.ts、src/types/api/account.ts、src/types/api/errors.ts、src/lib/legal.ts、src/features/user/、src/features/record/components/GpsGatePage.tsx、src/features/record/components/LiveRecordPage.tsx、src/app/router.tsx、src/app/ConsentGate.tsx、src/locales/zh-TW.ts、supabase/functions/api/、supabase/functions/_shared/errors.ts、新的 migration、scripts/check-legal.mjs、.github/workflows/pr-check.yml、supabase/README.md。
- API：`POST /me/consents` 為新增；`POST /me/profile` 多一個選填的 `consents`；目前使用者的回應多一個 `pendingConsents`。都是相容的變更，留在 `/api/v1`。
- 套件：不新增。
