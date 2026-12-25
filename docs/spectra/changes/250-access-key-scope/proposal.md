## Why

#247 的個人存取金鑰一律能讀運動紀錄、趨勢與標籤，所有金鑰權限相同。使用者可能只想讓某個工具讀統計，不讀紀錄細節；之後新增可讀的資料時，也不該讓既有金鑰自動多出權限。需要建立金鑰時勾選可讀範圍，金鑰只能讀勾選的部分（最小權限）。

規格（`docs/specs/`）沒有個人存取金鑰與範圍，全部為「暫定」（金鑰規格由 #254 補）。

## What Changes

- 資料庫：`access_keys` 新增 `scopes text[]`（migration `20261225020000_access_key_scopes.sql`）。預設全部範圍，既有金鑰視為全部範圍；檢查至少一項，且只能是 `records`、`trends`、`tags`。`authenticated` 補上這個欄位的讀取權限
- 範圍對應路徑（白名單，預設拒絕）：`records` 為 `/activities`、`/activities/{id}`、`/activities/max-distance`；`trends` 為 `/trends/{summary,weekly-kcal,personal-records}`；`tags` 為 `/tags`。新增的端點不屬於任何範圍
- API：建立時可帶 `scopes`（至少一項、不可重複、沒帶為全部）；回應與列表都有 `scopes`；範圍外的 GET 回 `access_key_forbidden`，在查任何資料前就擋下
- 前端：建立表單新增「可讀取的範圍」核取方塊（預設全勾，一項都不勾時提示並不送出）；列表顯示每把金鑰的範圍
- 測試：行為測試（只有某範圍的金鑰，範圍內不被擋、其他範圍被擋；空陣列、重複、未知範圍被拒）、元件測試、`test:db` 的資料庫檢查與端對端

## Decisions

- **三個範圍而不是更細**：對應 #247 已開放的三組端點，先不拆到欄位層級（例如隱藏備註）
- **不能改既有金鑰的範圍**：要改就重建，避免「權限被悄悄放大」的操作
- **範圍存在資料庫、每次請求都查**：與撤銷、過期一致，修改立即生效

## Non-Goals

- 寫入範圍、修改既有金鑰的範圍、以欄位為單位的控制

## Impact

- 影響檔案：`supabase/migrations/`、`supabase/functions/api/{session.ts,services/accessKeys.ts}`、`src/types/api/accessKeys.ts`、`src/features/user/components/account/AccessKeySection.tsx`、`src/locales/zh-TW.ts`
- 跨模組：無
- 部署順序：先套用 migration 再部署 api 函式（api 會讀 `scopes` 欄位）
- 與 #251（呼叫紀錄）會改到同一批檔案；#250 先做
- Affected specs: none
