# 後端（Supabase）

資料表、權限、資料庫函式與 `/api/v1` 的 Edge Function 都在這個資料夾。設計理由見 `docs/spectra/changes/archive/2026-12-07-21-supabase-schema/design.md`，已實作的行為見 `docs/spectra/specs/`（`api-gateway`、`api-endpoints`、`auth-api`、`data-schema`）。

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
4. 開發轉發：把 `.env.example` 複製成 `.env.local`，填 `API_PROXY_TARGET=https://xxvzvihyaqmjwamtwdwa.supabase.co`（dev 專案的網址，不是金鑰）。`npm run dev` 會把 `/api/` 轉到這個專案的 `api` 函式。前端不需要任何 Supabase 金鑰。
5. 測試金鑰：把 `.env.test.example` 複製成 `.env.test.local`，填入 dev 專案的 URL、anon key 與 service_role key（後台 **Project Settings → API Keys**）。
   要對驗證用專案跑測試時，另外複製一份 `.env.verify.local`，填驗證用專案的值。

`*.local` 都不進版控。service_role key 能略過所有權限，只放在自己的電腦，組員之間用密碼管理工具分享，不貼在 issue、PR 或聊天室。

## 測試

| 指令                               | 內容                                                             | 需要                             |
| ---------------------------------- | ---------------------------------------------------------------- | -------------------------------- |
| `npm run test`                     | 前端測試與 `supabase/functions/_shared` 的純計算模組，不連資料庫 | 無                               |
| `npm run test:db`                  | `supabase/tests/`：權限、資料庫函式、端點，連 dev 專案           | `.env.test.local`                |
| `npm run test:db -- --mode verify` | 同上，改連驗證用專案                                             | `.env.verify.local`              |
| `npm run smoke:api`                | 部署後經由 Vite proxy 走一次註冊、登入、新增、列表、登出         | `npm run dev`、`.env.test.local` |

每個測試自己建立隨機 email 的測試帳號，結束時刪除；刪除帳號會連帶刪除該帳號的資料（頭像檔案除外，測試自己刪）。API 測試在 Node 直接呼叫 `api` 函式的 Hono app（`app.request()`），與部署後走同一段程式，不必先部署。會寄信的操作（忘記密碼、修改 Email）在測試中換成記錄呼叫，不寄出真的信。

注意：Supabase Auth 依 IP 限制登入次數（實測連續約 35 次後回傳 429）。`.env.test.local` 沒有 `AUTH_SECRET_KEY` 時，`test:db` 一次跑完全部檔案可能碰到，API 會回傳 `rate_limited`；設定方式見「Auth 頻率限制與 secret key」。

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

只有一支 `api` 函式，提供全部 `/api/v1` 路由：

```bash
npx supabase functions deploy api --use-api --project-ref xxvzvihyaqmjwamtwdwa
```

部署後執行 `npm run smoke:api` 確認。`supabase/config.toml` 的 `[functions.api] verify_jwt = false`：登入前的請求沒有 JWT，登入檢查由函式自己做。

函式資料夾：`index.ts`（只負責 `Deno.serve`）、`app.ts`（Hono app）、`routes/`（每條路由的定義與 OpenAPI 說明）、`services/`（處理邏輯）、`deno.json`（套件版本，與 `package.json` 相同）。函式可以匯入 `src/types/`；被匯入的檔案不能用 Vite 專屬語法或瀏覽器 API，檔案之間的 import 要寫 `.ts` 副檔名。

## Auth 設定

`supabase/config.toml` 是雲端 Auth 設定的唯一來源：要改設定時改這個檔案、走 PR，再推到雲端。推送前一定先看差異，只應該出現這次要改的項目：

```bash
npx supabase config diff --remote=xxvzvihyaqmjwamtwdwa
npx supabase config push --remote=xxvzvihyaqmjwamtwdwa
```

不加 `--remote=` 時是驗證用專案。dev 專案的 `site_url` 是 `http://localhost:5173`，內建寄信服務每小時只寄 2 封，而且只寄給專案成員的信箱。

重設密碼信範本 `supabase/templates/recovery.html`（連結開在跑著 `npm run dev` 的那台電腦的 `/reset-password`）在 `config.toml` 裡先註解：免費方案用內建寄信服務時不能改範本，`config push` 會回 `entitlement_required`。接上自訂 SMTP（Resend 或 Postmark）後再取消註解。在那之前，預設範本的連結無法完成 `POST /auth/password/reset`。

### Auth 頻率限制與 secret key

Supabase Auth 依 IP 限制登入、註冊等次數。登入都由 `api` 函式代發，所以要轉送使用者 IP，否則全站共用一個額度（見 design.md「Auth 頻率限制依使用者 IP 計算」）。設定步驟：

1. 後台 **Project Settings → API Keys** 建立 secret key（`sb_secret_` 開頭；舊的 `service_role` key 不能用）。
2. 雲端的 `api` 函式會自動讀 Supabase 提供的 `SUPABASE_SECRET_KEYS`，不必另外設定 secret。
3. 後台 **Authentication → Rate Limits** 開啟 **Enable IP address forwarding**。每個專案要分別開；`config.toml` 不管理這項，`config diff` 看不出來。
4. 測試也要用：在 `.env.test.local` 填 `AUTH_SECRET_KEY`。每個測試請求會用不同的 IP，一次跑完全部測試也不會被擋。

沒有設定 `AUTH_SECRET_KEY` 時，API 照常運作，只是不轉送 IP。

## 前端怎麼呼叫 API

前端只呼叫同源的 `/api/v1/...`，透過 `src/lib/apiClient.ts`（見 `docs/conventions/react-patterns.md`「API 與資料取得」）。

- **文件**：`npm run dev` 後開 <http://localhost:5173/api-docs/index.html>（Swagger UI）。文件由 `/api/v1/openapi.json` 產生，和實際的驗證規則是同一份定義。
  在 Swagger UI 試打要登入的路由：先用 `POST /auth/login` 登入（瀏覽器會存 Cookie），或在 **Authorize** 填 access token。
- **型別**：請求與回應的 Zod schema 在 `src/types/api/`，前端直接使用。
- **時間**：時間點一律 epoch 毫秒（UTC）；日期是使用者時區的 `YYYY-MM-DD`。
- **登入**：`POST /auth/login` 成功後，API 設定 `dr_access`、`dr_refresh` 兩個 HttpOnly Cookie（30 天），過期時 API 自動換新；前端讀不到也不用處理 token。
- **跨站請求防護**：POST、PUT、PATCH、DELETE 要帶 `X-Requested-With: daemon-run`（`apiClient` 會自動加），缺少時回傳 `csrf_rejected`。
- **版本**：`/api/v1` 內只做相容的變更（新增路由、回應新增欄位、請求新增選填欄位）；不相容的變更開 `/api/v2`，`v1` 保留到前端全部改完。
- **並行修改**：編修、隱藏、刪除、還原要帶讀到的 `version`；別人先改過時回傳 `conflict`，請重新讀取。

### 轉發

- 開發：`vite.config.ts` 把 `/api/` 轉到 `API_PROXY_TARGET` 的 `/functions/v1/api/`。
- 正式環境：部署平台尚未確定，先假設 Vercel。前端專案根目錄的 `vercel.json` 加上（**尚未建立，部署平台確定後再加**）：

  ```json
  {
    "rewrites": [
      {
        "source": "/api/:path*",
        "destination": "https://<正式專案 ref>.supabase.co/functions/v1/api/:path*"
      }
    ]
  }
  ```

  Vercel 轉發最多等 120 秒，GPX 大檔（約 30 秒）在範圍內；20 MB 的上傳能否經過 Vercel 轉發還沒實測。

### 錯誤代碼

失敗時回傳 `{ "error": { "code" } }`，`apiClient` 會轉成 `ApiError`。代碼清單在 `src/types/api/errors.ts`，每條路由可能的代碼列在 Swagger UI。

| code                  | HTTP | 情況                                                     |
| --------------------- | ---- | -------------------------------------------------------- |
| `duration_too_short`  | 422  | 時長未滿 10 分鐘                                         |
| `invalid_file_type`   | 422  | 上傳的不是 GPX，或頭像不是 JPG／PNG                      |
| `invalid_gpx`         | 422  | GPX 毀損或含外部實體參照                                 |
| `file_too_large`      | 413  | GPX 超過 20 MB，或頭像超過 5 MB                          |
| `possible_duplicate`  | 409  | 匯入時間與既有紀錄重疊；確認後帶 `confirmDuplicate` 重送 |
| `field_read_only`     | 422  | GPS／匯入紀錄修改時間、距離、爬升                        |
| `conflict`            | 409  | 依據的版本已過期                                         |
| `not_found`           | 404  | 紀錄不存在、不屬於本人，或刪除已滿 30 天；路徑不存在     |
| `invalid_password`    | 401  | 刪除帳號、修改 Email 或密碼時，目前密碼錯誤              |
| `unauthorized`        | 401  | 沒有登入，或登入已失效                                   |
| `invalid_request`     | 400  | 請求格式錯誤                                             |
| `invalid_credentials` | 401  | 登入時 Email 或密碼不正確                                |
| `account_locked`      | 429  | 連續 5 次登入失敗，15 分鐘內不可登入                     |
| `email_taken`         | 409  | 註冊或修改 Email 時，該 Email 已有帳號                   |
| `reset_link_invalid`  | 410  | 重設密碼連結已過期或已使用                               |
| `csrf_rejected`       | 403  | 寫入請求缺少 `X-Requested-With`                          |
| `rate_limited`        | 429  | Supabase Auth 的頻率限制，稍後再試                       |
