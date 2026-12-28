## 1. 規格與套件

- [x] 1.1 規格：`docs/specs/05-notification/notification.md` 帳號安全的管道改成 App 內與信箱，新增「帳號安全通知」一節（觸發、內容、已知裝置的定義）、FR-NOTI-10、AC-NOTI-09..12、KnownDevice；同步 `covers`、`INDEX.md`、`glossary.md`、`account.md`。驗證：`spectra validate 40-email-notifications` 通過、編號連續
- [x] 1.2 加入套件（設計：範本用 React Email（使用者 2026-12-20 決定））：根目錄 `package.json` 的 devDependencies 加 `@react-email/components`（內含 render）；`api/deno.json` 加 imports 與 JSX 設定；`tsconfig.node.json` 納入 `.tsx`；`docs/conventions/react-patterns.md`「套件」表寫用途與注意事項。驗證：`npm run typecheck` 通過，edge-runtime 能載入範本並回傳 HTML

## 2. 寄信與範本

- [x] 2.1 寄信依賴（設計：寄信放在 `ApiDeps.email`，test:db 換成記錄呼叫）：`EmailSender` 介面、Resend 版本、沒有金鑰時只記錄的版本；`createDeps` 依 `RESEND_API_KEY` 選擇，`createTestDeps` 換成記錄版本。驗證：單元測試確認 Resend 請求的網址、標頭、寄件人與內容；沒有金鑰時不呼叫 fetch [after: 1.2]
- [x] 2.2 範本：`EmailLayout` 與 `AccountSecurityEmail`（三種 kind），繁體中文、外觀照 #27 設計稿，產生 HTML 與純文字版，帳號安全信沒有退訂連結（NFR-COM-11）。驗證：單元測試確認三種 kind 的主旨與內文含時間、瀏覽器、刪除日，且沒有退訂連結 [after: 1.2]

## 3. 帳號安全通知

- [x] 3.1 `notifyAccountSecurity`（需求：Account security events notify the user in app and by email；設計：帳號安全通知集中在 `notifyAccountSecurity`）：建立 `account_security` 通知並寄信，時間依使用者時區，失敗只記錄。驗證：單元測試確認建立通知與寄信各一次、寄信失敗不丟錯 [after: 2.1, 2.2]
- [x] 3.2 修改密碼、重設密碼、申請刪除帳號接上 `notifyAccountSecurity`（FR-ACC-01、FR-AUTH-10、FR-ACC-02）。驗證：測試名稱以 `AC-NOTI-12`、`AC-ACC-03` 開頭；重設密碼與寄信失敗的情境各一條 [after: 3.1]（test:db 的測試在 `supabase/tests/accountSecurity.test.ts`，待 4.2 在驗證用專案執行）
- [x] 3.3 已知裝置的資料表與函式（需求：New devices are recognised by a long-lived device cookie；設計：新裝置：長期裝置 Cookie＋`internal.known_devices`）：新 migration 建立 `internal.known_devices` 與 `public.register_login_device`，只給 service role。驗證：本機資料庫套用後，第一次登記回傳 false、同一識別再登記回傳 false、另一個識別回傳 true；`npm run test:db` 有對應測試
- [x] 3.4 登入流程：`logIn` 成功後讀寫 `dr_device` Cookie 並登記，新裝置才通知；`verifyEmail` 只登記；User-Agent 轉成瀏覽器與作業系統。驗證：測試名稱以 `AC-NOTI-09`、`AC-NOTI-10`、`AC-NOTI-11` 開頭；User-Agent 判斷的單元測試 [after: 3.1, 3.3]（單元測試在 `services/devices.test.ts`；test:db 同 3.2）

## 4. 收尾

- [x] 4.1 文件：`supabase/README.md`「寄信」補上 Edge Function 的 `RESEND_API_KEY` secret 與本機不寄信的行為；PR 說明列出部署需要的設定。驗證：內容審閱
- [x] 4.2 驗收：`npm run lint`、`format:check`、`typecheck`、`build`、`test` 通過，`npm run test:db` 在驗證用專案通過；AC-NOTI-09..12、AC-ACC-03 各有測試對應。驗證：貼出各指令結果 [after: 3.2, 3.4, 4.1]
  - 2026-12-24 在 dev（df0378a）執行：`lint`（0 錯誤，只有既有的 warning）、`format:check`、`typecheck`、`build` 通過；`test` 1527/1530，失敗的 TrendsPage、router、元件展示頁是逾時，單獨重跑通過
  - `test:db`：#185 已合併並部署到 dev 專案，所以改在 dev 專案執行。274/275，唯一失敗的是 `apiGateway.test.ts` 仍寫死登入只設 2 個 Cookie，沒算到 3.4 加的 `dr_device`（屬性相同）；封存 PR 改成比對三個 Cookie 名稱後重跑通過
  - AC 對應：AC-NOTI-09..11 在 `services/devices.test.ts` 與 `supabase/tests/accountSecurity.test.ts`；AC-NOTI-12 在 `accountSecurity.test.ts`；AC-ACC-03 在 `accountSecurity.test.ts`、`accountDeletion.test.ts` 與 `AccountSettings.test.tsx`
