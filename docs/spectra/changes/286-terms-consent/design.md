## Context

- 目前沒有任何條款或同意的程式。註冊有信箱與 Google 兩條路，會合在「建立角色」；GPS 開關存在 localStorage、預設開啟，開始運動的定位畫面在瀏覽器已允許時會直接定位。
- 登入狀態由 `AuthProvider` 啟動時讀一次目前使用者（`staleTime: Infinity`），`AuthGuard` 依它導頁。
- `src/types/` 由前端與 Edge Function 共用，改到它就會觸發 dev 專案部署。
- 沒有設計稿；版面沿用既有元件（AuthLayout、Checkbox、PopupDialog、Button），截圖附在 PR。

## Goals / Non-Goals

**Goals:**

- 三份文件有版本、有公開網頁，發布後不能改。
- 每個帳號同意了哪一版查得到；同一版只問一次。
- 同意前不讀取定位。

**Non-Goals:**

- 期滿永久刪除（FR-ACC-04）的排程：另開 issue。
- API 因沒有同意而拒絕請求：規格暫定只擋在前端。
- 年齡欄位、同意紀錄另外保留：規格待確認。
- 原生 App 的定位權限（#238）。
- 後台管理條款的畫面：改版走 PR。

## Decisions

### 正文放 Markdown 檔，版本清單放前後端共用的 TypeScript

正文在 `src/legal/<代碼>/<日期>_<描述>.md`，開頭是 `version`、`summary`、`requiresConsent`。後端讀不到這些檔案，所以 `src/types/legal.ts` 另有只含 `version` 與 `requiresConsent` 的清單，前後端都用它判斷。兩邊重複的欄位由檢查腳本比對，不一致就不通過。

不把正文存進資料庫：公開網頁就得依賴 API，長文寫在 SQL 裡也難以審查。

### 需要同意的判斷是共用的純函式

`pendingDocuments(consents, versions)`：找出最近一次 `requiresConsent` 的版本，帳號沒有該版或之後版本的紀錄就需要同意。後端用它算 `pendingConsents`，測試用自訂的版本清單涵蓋改版情況。

### 目前使用者的回應帶 pendingConsents

`GET /auth/session`、登入、驗證信箱的回應多一個 `pendingConsents`。啟動時就知道要不要問，開始運動時不用再連線，同意過的人離線也能用 GPS。schema 設為選填：前端比後端先部署的幾分鐘內，舊回應沒有這個欄位，視為沒有需要同意的文件，不會讓使用者登入失敗。

### 同意紀錄由 API 以 service role 寫入

`public.user_consents`，（user_id, document, version）唯一，重複送出時忽略。前端角色只有 select 權限與「讀自己的」政策，沒有 insert、update、delete。同意時間用資料庫的 `now()`。

### 建立角色時一併記錄同意

`POST /me/profile` 多一個選填的 `consents`。先寫同意紀錄再建立個人資料：第二步失敗時使用者重送，同意紀錄不會重複。沒帶 `consents` 的請求（舊版前端）照樣建立角色，進入 App 時由同意畫面補問。

### 同意畫面包在 AppLayout 外面，網址不變

`ConsentGate` 包住登入後的版面：有需要同意的隱私權政策或服務條款時改顯示 `ConsentPage`，同意後原本的頁面直接出現，網址與路由 state 都還在。`/workout/live/` 底下不擋。Google 帳號刪除前的確認會回到設定頁，那時仍在同意畫面，所以 `ConsentPage` 也要處理這個結果。

### 定位資料同意在開始運動與設定共用一個彈窗

`LocationConsentDialog` 顯示定位資料說明全文與「不同意」「同意」。`GpsGatePage` 沒有同意時一律停在說明頁，按「允許定位」才開彈窗；設定的開關在沒同意時顯示為關，打開時開同一個彈窗。關閉彈窗（Esc 或關閉鈕）視為還沒決定，不改任何設定。`LiveRecordPage` 沒有同意時當作只計時，避免直接輸入網址繞過；恢復紀錄中的運動不受影響。

### Markdown 只支援用到的語法，不加套件

正文只有標題、段落、清單與連結，自己寫一個小的解析函式輸出 React 元素，不使用 `dangerouslySetInnerHTML`。遇到不支援的語法時檢查腳本不通過。

### 用腳本在 PR 檢查擋下修改已發布的版本

`scripts/check-legal.mjs` 比對 base 分支：已存在的條款檔被修改、改名或刪除就失敗；同時檢查檔名、檔頭與版本清單一致，日期遞增，第一版需要同意，沒有未填的空格。做成 `pr-check.yml` 的獨立 job。

## Implementation Contract

**資料與介面**

- `legalDocumentSchema`：`'privacy' | 'terms' | 'location'`；`LEGAL_VERSIONS: Record<LegalDocument, { version: string; requiresConsent: boolean }[]>`，由舊到新。
- `consentInputSchema`：`{ document, version }`。`POST /api/v1/me/consents` 請求 `{ consents: ConsentInput[] }`（1 到 3 筆），回應 200 `{ pendingConsents: LegalDocument[] }`。
- `POST /api/v1/me/profile` 請求多選填 `consents: ConsentInput[]`。
- `currentUserSchema` 多選填 `pendingConsents: LegalDocument[]`。
- 錯誤代碼 `terms_outdated`（409）：任一筆不是目前版本時整個請求都不記錄。
- 資料表 `public.user_consents(id uuid, user_id uuid, document text, version date, agreed_at timestamptz)`。

**行為**：見 specs 的各個 Scenario。

**失敗時**

- 條款內容載入失敗：彈窗與公開網頁顯示錯誤與重試；定位彈窗在內容顯示前不能按「同意」。
- 送出同意失敗：留在原畫面並提示；`terms_outdated` 顯示「條款已更新，請重新整理後再看一次」。

**驗收**：每條 AC 至少一個測試；`npm run test`、`npm run test:db`（本機或 verify 專案）、`npm run typecheck`、`npm run lint`、`npm run format:check`、`node scripts/check-legal.mjs` 通過；改到 GPS 即時紀錄流程，跑 `npm run test:e2e`。

**範圍**：只做上列行為。不改熱量、上傳、通知。

## Risks / Trade-offs

- [前端與後端部署有幾分鐘落差，新版條款前端先上線時後端會回 `terms_outdated`] → 提示重新整理後再試，後端部署完就正常。
- [正文與程式實際行為不一致] → 正文逐項對照資料表；NFR-COM-03 的外部服務表註明兩邊要一起改。
- [隱私權政策寫的 30 天刪除還沒有實作] → 列為上線前條件，寫在 PR。
- [正文未經法律專業確認] → PR 維持 draft，並列為合併前條件。
- [E2E 的測試帳號沒有同意紀錄，會先看到同意畫面] → 測試帳號建立時補上同意紀錄。

## Migration Plan

1. 規格 PR 合併後，本 PR 由 draft 改為可審查。
2. 合併後 `deploy-dev.yml` 套用 migration 並部署 api；既有帳號下次進入 App 會看到同意畫面。
3. 回復：還原 PR。`user_consents` 留著不影響舊程式。

## Open Questions

- 營運者名稱與聯絡信箱已由使用者提供並填入（daemonrun、daemonrun.app@gmail.com）；條款正文仍待具法律專業的人確認。
- 未成年人、訂單與同意紀錄的保留、鹹酥雞退款規則，見規格「待確認」。
