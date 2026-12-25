## Why

#221 的唯讀 MCP 目前要使用者從瀏覽器複製 `dr_access`，這個 token 約 1 小時就過期，每次都要重新複製。需要一種長期有效、只能讀、可隨時撤銷的憑證，讓 MCP 等外部工具不必碰登入憑證。

規格（`docs/specs/`）沒有個人存取金鑰與 MCP 的需求，以下全部為「暫定」；若要對一般使用者開放，另開文件 PR 補規格。本 change 沒有對應的 FR／AC。

## What Changes

- 新資料表 `public.access_keys`（migration `20261225010000_create_access_keys.sql`）：只存金鑰的 SHA-256、前綴（顯示用）、名稱、建立／到期／最後使用時間。RLS：本人只能讀（不含雜湊欄位）與刪除自己的金鑰；新增與更新最後使用時間只有 api 函式（service role）做
- 金鑰管理 API（`/api/v1/me/access-keys`）：建立（要帶目前的登入密碼，錯誤回 `invalid_password`；回傳明文，只有這一次）、列表、撤銷（刪除該列，立即生效）。名稱 1–40 字；有效期限 1、3、15、30、60、90 天或不過期（預設 90 天）；選不過期時畫面以紅字警告外洩風險；每人最多 10 把（暫定）
- 驗證：`Authorization: Bearer drk_<43 字元>`。固定前綴 `drk_` 與 Supabase 的 JWT（`eyJ`）區分
  - 金鑰只能呼叫 GET／HEAD：POST、PUT、PATCH、DELETE 一律回 `access_key_forbidden`（403），在查任何資料前就擋下
  - 金鑰只能讀路徑白名單（預設拒絕）：`/activities`、`/activities/{id}`、`/activities/max-distance`、`/trends/{summary,weekly-kcal,personal-records}`、`/tags`。個人資料與信箱（`/me`、`/auth`）、通知、好友與邀請碼、荷包蛋與角色、徽章、已刪除的紀錄一律拒絕（徽章暫定不開，MCP 用不到）
  - GPS 座標：目前沒有任何端點回傳座標（只有 `hasTrack`），`activities.test.ts` 守住這點
  - 金鑰不能管理金鑰：`/me/access-keys` 三個端點（含 GET）用金鑰呼叫一律 `access_key_forbidden`
  - 不存在、已撤銷、已過期、格式錯誤都回 `unauthorized`（401）；每次請求都查資料庫，所以撤銷與過期立即生效
  - 速率限制：每把金鑰每分鐘最多 60 次（暫定），超過回 `rate_limited`（429）。記在 Edge Function 實例的記憶體，多實例各自計算，用來擋失控的迴圈，不是精確配額
  - 金鑰請求不更新好友的「最後上線時間」（`touchLastSeen`）：MCP 讀資料不算使用者上線
- 建立金鑰時寄通知信並新增 App 內安全通知（新的 `access_key_created` 種類，沿用帳號安全通知；內容只有名稱、期限、時間、裝置，不含金鑰），提醒使用者不是本人時撤銷並重設密碼
- 前端：設定 → 帳號設定新增「個人存取金鑰」區塊：建立（名稱、期限，按建立後再輸入密碼確認）、列表（名稱、前綴、建立時間、到期日、最後使用時間）、撤銷（先確認）；建立後的視窗顯示一次明文與複製鈕
- 共用 zod schema：`src/types/api/accessKeys.ts`；新增錯誤代碼 `access_key_forbidden`、`access_key_limit_reached`；OpenAPI 文件加入新端點與說明
- 測試：不連網路的行為測試（寫入被拒、過期被拒、撤銷後被拒、不可用金鑰管理金鑰、明文不落地不進日誌）、前端元件與 API 實作測試、`test:db` 的 RLS 與端對端測試

## Decisions

- **金鑰如何取得資料庫身分**：金鑰不是 Supabase JWT，但讀取仍要受 RLS 限制（不改成 service role 加手動篩選，避免漏篩外洩他人資料）。驗證通過後，api 函式代擁有者以 admin 產生一次性登入連結並立即兌換，取得短效 token 建立 RLS client；token 只留在伺服器記憶體（同一個 isolate 內重用，到期前 5 分鐘換新），不回傳給呼叫端。副作用：Supabase Auth 的 sessions 會多出這類紀錄，`last_sign_in_at` 會被更新
- **雜湊**：金鑰是 256 bits 隨機值，直接用 SHA-256，不需要加鹽或慢雜湊
- **撤銷＝刪除該列**：不留已撤銷的紀錄，列表只顯示有效與已過期（可撤銷清除）的金鑰
- **只能讀＝GET／HEAD 加路徑白名單**：白名單內都是純讀取端點，沒有副作用；新增的端點預設不開放給金鑰

## Non-Goals

- 細部權限範圍（scope）、寫入金鑰、金鑰輪替、IP 限制、使用次數統計
- 撤銷金鑰時寄通知信、記錄每次呼叫的路徑、Google 登入（後續才有）使用者的重新驗證方式（後續可加）
- 遠端 MCP 與多使用者授權
- 不改規格文件：以另一個文件 PR 補

## Impact

- 影響檔案：`supabase/migrations/`、`supabase/functions/api/{session,app}.ts`、`routes/accessKeys.ts`、`services/accessKeys.ts`、`supabase/functions/_shared/errors.ts`、`src/types/api/{accessKeys,errors}.ts`、`src/features/user/`（`accessKeysApi*`、`useAccessKeys`、`AccessKeySection`、`AccountSettings`）、`src/locales/zh-TW.ts`
- 跨模組：無（只動會員模組；其他模組的 GET 端點行為不變）
- `mcp/README.md` 屬 #221（尚未合併），改動內容另外交付，待 #221 合併後套用
- 風險：金鑰外洩等於他人可讀全部運動紀錄至到期或撤銷，UI 與文件已提醒；test:db 需連雲端 dev 專案才能驗證金鑰換身分的流程
- Affected specs: none
