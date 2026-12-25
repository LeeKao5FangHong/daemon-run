## Why

#247 的金鑰只記「最後使用時間」。懷疑金鑰外洩時，使用者看不出誰在什麼時候呼叫了什麼，只能直接撤銷；被限流（每分鐘 60 次）時也看不出原因。需要最近的呼叫紀錄，讓使用者判斷是不是自己的工具在用。

規格（`docs/specs/`）沒有個人存取金鑰與呼叫紀錄，全部為「暫定」（金鑰規格由 #254 補）。

## What Changes

- 資料庫（migration `20261225030000_create_access_key_logs.sql`）：新資料表 `access_key_logs`（金鑰、使用者、時間、方法、路徑、狀態碼、遮蔽後的來源），金鑰撤銷時一併刪除。RLS：本人只能讀自己的；寫入只能透過 `record_access_key_call`（`security definer`，只開給 service role），函式寫入後只留這把金鑰最近 100 筆
- 記錄時機：api 函式找得到金鑰擁有者之後的每個結果都記一筆：成功、被擋（403 `access_key_forbidden`）、太頻繁（429）、身分換取失敗（401）。找不到的金鑰（不存在、已撤銷、已過期、格式錯誤）沒有地方可記，不記
- 記什麼：時間、方法、路徑（不含查詢參數，去掉 `/api/v1` 前綴，最長 200 字）、狀態碼、遮蔽後的來源（IPv4 最後一段與 IPv6 後半段不留，看不懂的格式不記）。不記金鑰、查詢參數、請求內容與回應內容
- 寫入不拖慢也不影響請求：不等寫入完成，失敗只記錄訊息（不含金鑰）；在 Edge Function 交給 `EdgeRuntime.waitUntil`，回應送出後仍能完成
- API：`GET /me/access-keys/{id}/logs`（本人，最近 100 筆、最新在前；不是本人的金鑰回 `not_found`；金鑰本身不能呼叫）
- 前端：金鑰列表每把多一個「使用紀錄」按鈕，展開才讀；顯示時間、方法與路徑、結果（成功、被擋下、太頻繁、驗證失敗）與來源；說明只記時間、路徑與結果

## Decisions

- **100 筆上限在資料庫函式內維護**：寫入與修剪在同一個交易，不會留下超過上限的資料，api 函式不用另外排程清理
- **來源只留遮蔽後的片段**：用來辨認是不是自己的網路，不累積完整的 IP
- **只記擁有者已確定的請求**：找不到擁有者的請求是任意字串，記下來只會變成垃圾資料或被拿來灌滿資料表
- **呼叫紀錄屬於金鑰管理**：讀取紀錄要用登入狀態，金鑰不能讀自己的紀錄

## Non-Goals

- 外洩警示（異常 IP 或頻率自動通知）、匯出紀錄、IP 白名單
- 保留超過 100 筆或依時間保留

## Impact

- 影響檔案：`supabase/migrations/`、`supabase/functions/api/{session.ts,routes/accessKeys.ts,services/accessKeyLogs.ts}`、`src/types/api/accessKeys.ts`、`src/features/user/{accessKeysApi*,queryKeys,hooks/useAccessKeys}`、`AccessKeySection.tsx`、`src/locales/zh-TW.ts`
- 跨模組：無
- 部署順序：先套用 migration 再部署 api 函式（api 會呼叫 `record_access_key_call`；函式不存在時只會在日誌留下錯誤，請求本身不受影響）
- 效能：每個金鑰請求多一次不等待的資料庫寫入
- 依賴 #250 的分支（同樣改 `session.ts` 與 `AccessKeySection`）
- Affected specs: none
