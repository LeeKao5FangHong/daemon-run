# 後端（Supabase）

資料表、權限、資料庫函式與 Edge Function 都在這個資料夾。設計理由見 `docs/spectra/changes/21-supabase-schema/design.md`（封存後在 `docs/spectra/specs/`）。

團隊不使用 Docker，所有人連同一組雲端專案。Supabase CLI 已固定為 devDependency，指令一律用 `npx supabase`。

## 兩個雲端專案

| 專案                        | Project ref            | 用途                                                          |
| --------------------------- | ---------------------- | ------------------------------------------------------------- |
| daemon run（dev）           | `xxvzvihyaqmjwamtwdwa` | 日常開發與 `npm run test:db`。只放已合併進 `dev` 的 migration |
| daemon run verify（驗證用） | `qsccqyhvgoxvnzhtsonk` | 測試還沒合併的 migration；可以隨時重設，不放重要資料          |

`supabase/config.toml` 連結的是驗證用專案，所以 `npx supabase db push --remote` 這類不指定 ref 的指令只會動到驗證用專案。

## 第一次設定

1. `npm install`
2. 登入 CLI：`npx supabase login`
3. 連結驗證用專案：`npx supabase link --project-ref qsccqyhvgoxvnzhtsonk`
4. 前端金鑰：把 `.env.example` 複製成 `.env.local`，填入 dev 專案的 URL 與 anon key（後台 **Project Settings → API Keys**）。
5. 測試金鑰：把 `.env.test.example` 複製成 `.env.test.local`，填入 dev 專案的 URL、anon key 與 service_role key。
   要對驗證用專案跑測試時，另外複製一份 `.env.verify.local`，填驗證用專案的值。

`*.local` 都不進版控。service_role key 能略過所有權限，只放在自己的電腦，組員之間用密碼管理工具分享，不貼在 issue、PR 或聊天室。

## 測試

| 指令                               | 內容                                                             | 需要                |
| ---------------------------------- | ---------------------------------------------------------------- | ------------------- |
| `npm run test`                     | 前端測試與 `supabase/functions/_shared` 的純計算模組，不連資料庫 | 無                  |
| `npm run test:db`                  | `supabase/tests/`：權限、資料庫函式、端點，連 dev 專案           | `.env.test.local`   |
| `npm run test:db -- --mode verify` | 同上，改連驗證用專案                                             | `.env.verify.local` |

每個測試自己建立隨機 email 的測試帳號，結束時刪除；刪除帳號會連帶刪除該帳號的資料。端點測試在 Node 直接執行各函式的 `handler.ts`，與部署後走同一段程式，不必先部署。

## 修改資料表（migration）

1. 在功能分支新增 migration：`npx supabase migration new <英文描述>`，寫在 `supabase/migrations/`。
2. 推到驗證用專案並測試：

   ```bash
   npx supabase db push --remote --yes
   npm run test:db -- --mode verify
   ```

   要確認能從頭建立時，重設驗證用專案（會清空資料）：`npx supabase db reset --remote --yes`

3. PR 合併進 `dev` 後，由一位組員推到 dev 專案，並在 PR 留言說明已推送：

   ```bash
   npx supabase db push --remote=xxvzvihyaqmjwamtwdwa
   ```

已推到 dev 專案的 migration 不要再修改，要改就新增一個 migration。

注意：Supabase 預設會把 public schema 新函式的執行權限給 anon 與 authenticated。只給後台用的函式要明確 `revoke ... from public, anon, authenticated`。

## 部署 Edge Function

```bash
npx supabase functions deploy <函式名稱> --use-api --project-ref xxvzvihyaqmjwamtwdwa
```

每個函式資料夾有 `index.ts`（只負責 `Deno.serve`）、`handler.ts`（處理邏輯）與 `deno.json`（`zod`、`@supabase/supabase-js` 的版本，與 `package.json` 相同）。函式可以匯入 `src/types/enums.ts`；被匯入的檔案不能用 Vite 專屬語法或瀏覽器 API。

## 前端可用的 API

前端只用 anon key 與使用者的登入 session，透過 `src/lib/supabase.ts` 呼叫。時間欄位在資料庫是 `timestamptz`，端點的請求與回應用 epoch 毫秒。

### 直接查表（RLS 只回傳本人的列）

| 資料                     | 表                                                                                | 可寫入                                             |
| ------------------------ | --------------------------------------------------------------------------------- | -------------------------------------------------- |
| 個人資料                 | `profiles`                                                                        | 新增、修改自己的列（`deletion_requested_at` 除外） |
| 紀錄列表、詳情、最近刪除 | `activities`、`effort_snapshots`、`segments`、`activity_edits`、`activity_tracks` | 否，走端點。刪除滿 30 天的紀錄不會回傳             |
| 每日彙總                 | `daily_summaries`                                                                 | 否                                                 |
| 通知                     | `notifications`                                                                   | 只能改 `read_at`                                   |
| 通知設定                 | `notification_prefs`                                                              | 新增、修改                                         |
| 徽章                     | `badges`（只有 active）、`user_badges`                                            | 否                                                 |

努力值不在任何前端讀得到的表（FR-EFF-05）。

### 資料庫函式（`supabase.rpc`）

| 函式                      | 參數                                           | 回傳                                                              |
| ------------------------- | ---------------------------------------------- | ----------------------------------------------------------------- |
| `get_trend_summary`       | `p_period`（`week`／`month`）、`p_anchor_date` | 本期與上期的熱量、運動時間、次數、運動天數、各類型距離            |
| `get_weekly_kcal`         | `p_from_date`、`p_to_date`                     | 每週（週一開始）各類型熱量與合計                                  |
| `get_personal_records`    | 無                                             | 最長距離、最長時間、最大爬升、最快 5 公里跑步、目前與最長連續週數 |
| `cancel_account_deletion` | 無                                             | `{ cancelled }`                                                   |

### Edge Function（`supabase.functions.invoke`）

| 函式                       | 請求                                                                                                | 回應                                                   |
| -------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `activities-create-manual` | `{ type, startedAt, elapsedSec, distanceM?, ascentM?, note? }`                                      | `{ activityId, version, kcal, brokenRecords, badges }` |
| `activities-import-gpx`    | multipart：`file`、`type`、`confirmDuplicate`（`"true"`）                                           | 同上                                                   |
| `activities-update`        | `{ activityId, version, changes: { type?, startedAt?, elapsedSec?, distanceM?, ascentM?, note? } }` | `{ activityId, version, kcal, badges }`                |
| `activities-set-state`     | `{ activityId, version, action: hide／unhide／delete／restore }`                                    | 同上                                                   |
| `account-delete`           | `{ password }`                                                                                      | `{ deletionRequestedAt, deletionScheduledAt }`         |

`version` 是讀到的紀錄版本；別人（或另一個分頁）先改過時回傳 `conflict`，請重新讀取。

### 錯誤代碼

端點失敗時回傳 `{ "error": { "code" } }`，`src/lib/apiError.ts` 的 `fromFunctionResponse` 會轉成 `ApiError`。

| code                 | HTTP | 情況                                                     |
| -------------------- | ---- | -------------------------------------------------------- |
| `duration_too_short` | 422  | 時長未滿 10 分鐘                                         |
| `invalid_file_type`  | 422  | 上傳的不是 GPX                                           |
| `invalid_gpx`        | 422  | GPX 毀損或含外部實體參照                                 |
| `file_too_large`     | 413  | 檔案超過 20 MB                                           |
| `possible_duplicate` | 409  | 匯入時間與既有紀錄重疊；確認後帶 `confirmDuplicate` 重送 |
| `field_read_only`    | 422  | GPS／匯入紀錄修改時間、距離、爬升                        |
| `conflict`           | 409  | 依據的版本已過期                                         |
| `not_found`          | 404  | 紀錄不存在、不屬於本人，或刪除已滿 30 天                 |
| `invalid_password`   | 401  | 刪除帳號時密碼錯誤                                       |
| `unauthorized`       | 401  | 沒有登入                                                 |
| `invalid_request`    | 400  | 請求格式錯誤                                             |
