每個任務完成時，相關測試、`npm run lint`、`npm run format:check`、`npm run typecheck` 要通過。規格 PR #288 合併前若有改動，先更新本 change。

NFR-COM 檢查項：NFR-COM-05（360 px 不破版）、NFR-COM-06（鍵盤可操作、勾選與按鈕有名稱）、NFR-COM-08（載入與錯誤提示、不顯示錯誤碼）、NFR-COM-11（文字放 locales）在 6.2 逐項確認。

## 1. 條款正文與版本

- [x] 1.1 落實「需要同意的判斷是共用的純函式」：新增 `src/types/legal.ts`（文件代碼、版本清單、`currentVersion`、`isCurrentVersion`、`pendingDocuments`），滿足 Only marked versions ask for consent again (FR-CONS-08) 的範例表。完成條件：`src/types/legal.test.ts` 逐列涵蓋範例表，測試名稱帶 AC-CONS-07、AC-CONS-08。
- [x] 1.2 [after: 1.1] 落實「正文放 Markdown 檔，版本清單放前後端共用的 TypeScript」：寫隱私權政策、服務條款、定位資料說明的第一版，內容對照資料表、排程、瀏覽器儲存與 NFR-COM-03 的外部服務表。完成條件：內容檢查每一項蒐集的資料都找得到對應的資料表或程式，外部服務與規格的表一致。
- [x] 1.3 [after: 1.1] 落實「Markdown 只支援用到的語法，不加套件」：新增 `src/lib/legal.ts`，解析檔頭與正文（標題、段落、清單、連結），並在打開時才載入檔案。完成條件：`src/lib/legal.test.ts` 涵蓋各種語法、不支援的連結協定，以及三份文件都能載入。
- [x] 1.4 [after: 1.2] 落實「用腳本在 PR 檢查擋下修改已發布的版本」與 Published versions cannot be changed (NFR-CONS-02)：新增 `scripts/check-legal.mjs` 與 `pr-check.yml` 的 job。完成條件：`scripts/check-legal.test.mjs` 或等效的 Vitest 測試在暫存 git repo 驗證 AC-CONS-12 的修改、刪除、改名、新增四種情況。

## 2. 後端

- [x] 2.1 [after: 1.1] 落實「同意紀錄由 API 以 service role 寫入」：新增 migration 建立 `public.user_consents` 與權限。完成條件：`supabase/tests/consents.test.ts` 的 AC-CONS-11 驗證只讀得到自己的，新增、修改、刪除都失敗。
- [x] 2.2 [after: 2.1] 落實 Consent is recorded per account and version (FR-CONS-04, NFR-CONS-01) 與 An outdated version is not recorded (FR-CONS-09)：新增 `POST /me/consents`、錯誤代碼 `terms_outdated`。完成條件：`supabase/tests/consents.test.ts` 的 AC-CONS-04、05、10 通過，重複送出只有一筆；前後端錯誤代碼比對測試通過。
- [x] 2.3 [after: 2.2] 落實「目前使用者的回應帶 pendingConsents」與「建立角色時一併記錄同意」。完成條件：`supabase/tests/consents.test.ts` 的 AC-AUTH-30 驗證建立角色後有兩筆目前版本的紀錄、`pendingConsents` 只剩 `location`；沒帶 `consents` 時照樣建立並列出兩份；版本過期時不建立角色。

## 3. 條款的顯示

- [x] 3.1 [after: 1.3] 落實 Legal documents have public pages (FR-CONS-01) 與 Each document keeps every version (FR-CONS-02, FR-CONS-03)：新增 `LegalContent`、`LegalDialog`、`LegalPage` 與三個路由。完成條件：`LegalPage.test.tsx` 的 AC-CONS-01、02 與 `LegalDialog.test.tsx` 的 AC-CONS-03 通過；載入失敗時顯示重試。
- [x] 3.2 [after: 3.1] 落實 Settings link to the documents (FR-CONS-10)。完成條件：`AccountSettings.test.tsx`、`PersonalSettings.test.tsx` 的 AC-CONS-13 通過。

## 4. 註冊與同意畫面

- [x] 4.1 [after: 3.1] 落實 Registration step one links to the legal documents (FR-AUTH-22)。完成條件：`RegisterPage.test.tsx` 的 AC-AUTH-29 通過。
- [x] 4.2 [after: 3.1, 2.3] 落實 Character creation requires consent to both documents (FR-AUTH-23)：新增 `ConsentCheckboxes`、`useConsent` 並用在「建立角色」。完成條件：`RegisterProfilePage.test.tsx` 的 AC-AUTH-30、31 通過，既有 AC-AUTH-04、14 補上勾選後通過。
- [x] 4.3 [after: 4.2] 落實 Existing accounts agree before continuing (FR-CONS-05, FR-CONS-06, FR-CONS-07) 與「同意畫面包在 AppLayout 外面，網址不變」。完成條件：`ConsentGate.test.tsx` 的 AC-CONS-04、06、07、08、09、10 通過，含 Google 帳號確認後回到同意畫面仍會刪除帳號。

## 5. 定位資料同意

- [x] 5.1 [after: 4.2] 落實 Location data consent comes before reading location (FR-REC-26)、A disabled GPS switch asks or uses the timer only (FR-REC-27) 與「定位資料同意在開始運動與設定共用一個彈窗」的開始運動部分。完成條件：`GpsGatePage.test.tsx` 的 AC-REC-33..38 通過，`LiveRecordPage.test.tsx` 驗證沒有同意時不讀取定位。
- [x] 5.2 [after: 5.1] 落實 GPS switch asks for location data consent (FR-PROF-09) 與 Choose whether to ask when GPS is off (FR-PROF-10)。完成條件：`PersonalSettings.test.tsx` 的 AC-PROF-13..16 通過。

## 6. 收尾

- [ ] 6.1 [after: 5.2] E2E 的測試帳號建立時補上同意紀錄，並跑 `npm run test:e2e`。完成條件：測試通過，或在 PR 寫明無法執行的原因。
- [ ] 6.2 [after: 5.2] 在瀏覽器逐一走過註冊、建立角色、同意畫面、公開網頁、GPS 同意與設定，手機 360 px 與電腦版都看過。完成條件：沒有破版與水平捲軸，截圖附在 PR。
- [ ] 6.3 [after: 6.1, 6.2] `supabase/README.md` 補上條款改版的步驟。完成條件：內容檢查步驟與 `scripts/check-legal.mjs` 的規則一致。
