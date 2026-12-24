# 元件、狀態與 API 寫法

## 套件

| 用途                                                  | 套件                                                                                         | 何時安裝                  |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------- |
| 路由                                                  | React Router                                                                                 | 專案初始化                |
| 伺服器資料（取得、快取、重新整理）                    | TanStack Query                                                                               | 專案初始化                |
| 樣式                                                  | Tailwind CSS                                                                                 | 專案初始化                |
| 字體（Noto Sans TC，OFL-1.1，自行託管）               | `@fontsource-variable/noto-sans-tc`                                                          | 匯入共用元件樣式          |
| 測試                                                  | Vitest、Testing Library                                                                      | 專案初始化                |
| E2E 測試（跨頁流程、定位、真實瀏覽器行為）            | `@playwright/test`（devDependency）                                                          | #87                       |
| 表單                                                  | React Hook Form                                                                              | 第一個有表單的功能        |
| 資料驗證（表單、API 回應）                            | Zod                                                                                          | 第一個有表單或 API 的功能 |
| 表單接 Zod 驗證                                       | `@hookform/resolvers`（只用 `zodResolver`）                                                  | 第一個有表單的功能        |
| 圖表                                                  | Recharts（每週熱量長條圖，FR-TRD-03）                                                        | 趨勢分析                  |
| 後端 API 路由與文件（只在 `supabase/functions/api`）  | Hono、`@hono/zod-openapi`                                                                    | #21（/api/v1）            |
| 後端存取 Supabase（只在 Edge Function 與 `test:db`）  | `@supabase/supabase-js`（devDependency）                                                     | #21                       |
| 通知信範本（只在 `supabase/functions/_shared/email`） | `@react-email/components`（devDependency）                                                   | #40                       |
| iOS、Android App 殼（技術驗證）                       | `@capacitor/core`、`@capacitor/ios`、`@capacitor/android`、`@capacitor/cli`（devDependency） | #241                      |
| App 的網址開啟（驗證信連結）、返回鍵                  | `@capacitor/app`                                                                             | #241                      |
| App 的背景定位（紀錄中鎖螢幕仍定位）                  | `@capacitor-community/background-geolocation`                                                | #241                      |
| App 的觸覺回饋（倒數、暫停、結算）                    | `@capacitor/haptics`                                                                         | #241                      |
| App 的紀錄暫存（原生檔案，取代 IndexedDB）            | `@capacitor/filesystem`                                                                      | #241                      |

**Capacitor 注意事項（#241 技術驗證）**：判斷是否在 App 裡一律用 `lib/platform.ts` 的 `isNativeApp()`。背景定位 plugin 只透過 `features/record/geo/nativeLocationSource.ts` 使用；iOS 開背景模式時若權限未定會改要「永遠允許」，所以權限只在定位頁（前景）詢問。觸覺回饋只透過 `lib/haptics.ts`，原生檔案只透過 `features/record/store/filesystemRecordingStore.ts`，兩者在網頁版都不呼叫。`@capacitor/filesystem` 的 Android 部分要 JDK 21 編譯，`android/settings.gradle` 的 foojay 外掛會自動下載。`ios/`、`android/` 由 `npx cap add`、`npx cap sync` 產生，不跑 Lint 與 Prettier；Capacitor 9 需要 Node 24 以上。

**React Email 注意事項**：只用在 Edge Function 的通知信，前端不 import。Deno 版本寫在 `supabase/functions/api/deno.json`，升級時要和 `package.json` 一起改。信件只能用表格與寫在標籤上的樣式，所以用它的元件（輸出表格），不用 Tailwind；文字放在 `_shared/email`，不放進前端的 `src/locales`。

新增其他套件由組員自行決定。決定後在 PR 描述說明用途與注意事項（例如使用範圍、與現有套件的分工），並把套件加進上表。

## 元件

**寫法**

- **必須**：只用函式元件，不寫 class 元件。
- **必須**：props 型別命名為「元件名 + Props」，寫在元件上方：

  ```tsx
  type ActivityListItemProps = {
    activity: Activity;
    onSelect: (id: string) => void;
  };

  export function ActivityListItem({ activity, onSelect }: ActivityListItemProps) {
    // …
  }
  ```

- **必須**：在參數直接解構 props。
- **建議**：一個元件超過約 150 行，或同時處理「取資料」和「畫畫面」時，就拆開。
- **建議**：選擇性的 props 給預設值，寫在解構裡：`{ size = 'md' }`。

**三種元件**（對應規格元件表的「類型」欄）

| 類型            | 職責                                                   | 放哪裡                   |
| --------------- | ------------------------------------------------------ | ------------------------ |
| 頁面（XxxPage） | 讀路由參數、呼叫 Hook 取資料、處理載入與錯誤、組合區塊 | `features/x/components/` |
| 區塊            | 一個功能內的畫面片段，資料從 props 進來                | `features/x/components/` |
| 共用            | 與功能無關的 UI，不知道任何資料模型                    | `src/components/`        |

區塊與共用元件**不直接呼叫 API**，資料由頁面或 Hook 提供，這樣才容易重複使用與測試。

## 狀態

依資料來源選擇放哪裡，由上往下找第一個符合的：

| 資料               | 放哪裡                              | 例子                                     |
| ------------------ | ----------------------------------- | ---------------------------------------- |
| 來自伺服器         | TanStack Query（透過功能內的 Hook） | 紀錄列表、徽章、通知                     |
| 可以放進網址       | URL query string                    | 列表篩選類型、趨勢的週／月               |
| 只有一個元件用     | `useState`                          | 對話框開關、輸入中的文字                 |
| 表單欄位           | React Hook Form                     | 註冊、手動輸入紀錄                       |
| 全站共用、很少變動 | Context                             | 登入狀態（AuthProvider）、單位與時區偏好 |

- **必須**：伺服器資料不要複製一份到 `useState` 或 Context，直接用 Query 的結果。
- **必須**：能從其他狀態算出來的值不要另存狀態，直接計算（例如篩選後的列表）。
- **建議**：Context 只放少數全站資料；暫不引入 Redux、Zustand 等全域狀態套件，等真的需要時再討論。

## API 與資料取得

前端只呼叫我們自己定義的 `/api/v1`（21-supabase-schema 決定），不直接使用 Supabase。路徑、請求與回應格式見 Swagger UI：`npm run dev` 後開 `http://localhost:5173/api-docs/index.html`。為了換後端時不必改元件與 Hook，每個功能的 API 仍分成「介面」與「實作」：

```
元件  →  Hook（features/x/hooks/）  →  API 介面（features/x/api.ts）  →  實作（features/x/api.http.ts）  →  lib/apiClient.ts
```

1. **`features/x/api.ts`**：定義這個功能的 API 介面與輸入輸出型別，並 export 目前使用的實作。Hook 只引用這個檔案。

   ```ts
   import { httpActivityApi } from './api.http';

   export type ActivityApi = {
     getActivities(params: ActivityListQuery): Promise<ActivityListResponse>;
     updateActivity(id: string, input: UpdateActivityRequest): Promise<ChangedActivityResponse>;
   };

   export const activityApi: ActivityApi = httpActivityApi;
   ```

2. **`features/x/api.http.ts`**：用 `apiClient` 實作上面的介面，並用 `src/types/api/` 的 schema 驗證回應。

   ```ts
   import type { ActivityApi } from './api';
   import { apiClient } from '@/lib/apiClient';
   import { activityListResponseSchema } from '@/types/api/activities';

   export const httpActivityApi: ActivityApi = {
     getActivities(params) {
       return apiClient.get('/activities', { query: params, schema: activityListResponseSchema });
     },
     // …
   };
   ```

3. **`features/x/hooks/`**：用 TanStack Query 包裝 `activityApi`，名稱照規格元件表（`useActivities`、`useUpdateActivity`）。
4. **`lib/apiClient.ts`**：發出請求、帶上 Cookie 與 `X-Requested-With`、把失敗轉成 `ApiError`。
5. **登入**：`lib/auth.ts` 定義 `AuthService` 介面（註冊、登入、登出、取得目前使用者），`lib/auth.http.ts` 呼叫 `/api/v1/auth/*` 實作。登入憑證存在 HttpOnly Cookie（NFR-AUTH-04），前端讀不到也不用處理 token。`AuthProvider` 與 `useAuth` 只引用 `lib/auth.ts`。

**請求與回應的型別**

- `src/types/api/` 是 API 的請求與回應 Zod schema，後端的路由與 OpenAPI 文件用同一份。前端的介面直接用這些型別（例如 `ActivityListResponse`），不另外定義一份。
- `src/types/api/` 與 `src/types/enums.ts` 也會被 Edge Function 匯入：不能用 Vite 專屬語法（`import.meta.env` 等）或瀏覽器 API，檔案之間的 import 要寫 `.ts` 副檔名。
- API 版本：`/api/v1` 內只做相容的變更（新增路由、回應新增欄位、請求新增選填欄位）；不相容的變更開 `/api/v2`。

**規則**

- **必須**：只有 `lib/apiClient.ts` 可以呼叫 `fetch`；各功能透過 `api.http.ts` 使用它。元件與 Hook 裡不直接寫 `fetch`、`axios`。
- **必須**：前端不 import `@supabase/supabase-js`，也不放任何 Supabase 金鑰。開發時的轉發目標放在 `.env.local` 的 `API_PROXY_TARGET`（不加 `VITE_` 前綴）。
- **必須**：前台 API 不回傳努力值（FR-EFF-05）；限制在資料庫權限與 API 的回應 schema，前端也不要主動要。
- **必須**：Query key 集中在各功能的 `queryKeys`，不在元件裡手寫字串陣列：

  ```ts
  export const activityKeys = {
    all: ['activities'] as const,
    list: (filters: ActivityFilters) => ['activities', 'list', filters] as const,
    detail: (id: string) => ['activities', 'detail', id] as const,
  };
  ```

- **必須**：編輯、刪除成功後讓相關的 Query 失效重新取得。編修紀錄會影響列表、詳情、趨勢、徽章（FR-EDIT-06），這些 key 都要失效。
- **必須**：`version` 過期時 API 回傳 `conflict`，畫面要請使用者重新讀取（NFR-EDIT-02）。
- **建議**：API 回應用 `src/types/api/` 的 schema 驗證，型別從 schema 推導（`z.infer`），避免型別和實際資料不一致。
- **必須**：前端不計算熱量、努力值等需要「可重現」的數字，以 API 回傳為準（NFR-KCAL-01）。前端只做顯示用的換算（單位、配速格式）。

## 表單

- **建議**：驗證規則寫在 `features/x/schemas.ts`，表單與 API 共用同一份 schema。
- **必須**：驗證範圍照規格的 FR，例如體重 20–200 kg（FR-AUTH-05）。錯誤訊息放在 `locales`。
- **必須**：送出中停用送出按鈕，避免重複送出（規格的 `SubmitButton`）。
- **必須**：錯誤訊息與欄位關聯（`aria-describedby`），符合 NFR-COM-06。

## 載入與錯誤

依 [NFR-COM-08](../specs/shared/nfr-common.md)：

- **必須**：載入超過 300 ms 顯示骨架或載入中；不要讓畫面空白。
- **必須**：錯誤以一般用語說明並提供重試，不顯示錯誤碼或英文例外訊息給使用者。
- **必須**：API 實作層（`api.http.ts` 透過 `apiClient`）把錯誤轉成統一的 `ApiError`（含 `status` 與給使用者看的訊息 key），元件只處理這一種錯誤。
- **必須**：404 顯示「找不到」頁面，不透露資源是否屬於別人（NFR-COM-02）。
- **建議**：在 `app/` 放一個最外層的 Error Boundary，避免單一元件錯誤讓整頁白屏。

## 樣式

使用 Tailwind CSS。

- **必須**：樣式用 Tailwind class 寫在 JSX 的 `className`，不另建元件專屬的 CSS 檔。
- **必須**：顏色、字級、間距等設計變數集中在 `src/styles/index.css` 的 `@theme`，元件用對應的 class（例如 `bg-primary`），不寫任意值（`bg-[#3b82f6]`）。
- **必須**：`src/styles/index.css` 是唯一的全域樣式檔，在 `main.tsx` 引入。
- **建議**：同一組 class 在多處重複時，抽成共用元件，不用 `@apply` 另寫 class。
- 合併或條件組合 class 的工具（例如 `clsx`、`tailwind-merge`）尚未採用，需要時依「套件」一節的規則加入。

## 測試

使用 Vitest + Testing Library。規則依 AGENTS.md「實作規則」：每列 AC 至少一個測試。

- **必須**：測試名稱以 AC 編號開頭，與規格的 AC 表對得上：

  ```ts
  it('AC-AUTH-04 體重未填或填 500 時「完成設定」不可按並提示 20–200 kg', async () => {
    // …
  });
  ```

- **必須**：測試檔與被測檔放在同一資料夾，檔名加 `.test`（見 [naming-and-structure.md](naming-and-structure.md)）。
- **必須**：元件測試用 Testing Library 的 `getByRole`、`getByLabelText` 等查詢，模擬使用者看得到的操作，不測內部 state。
- **必須**：前端測試不連真正的後端。Hook 與元件的測試用 `vi.spyOn(activityApi, 'getActivities')` 換掉 API 實作，這樣換後端時測試不用改。後端的資料庫與 API 整合測試另用 `npm run test:db`（見 `supabase/README.md`）。
- **建議**：純函式（單位換算、配速格式）優先寫單元測試，不需要 render 元件。

### E2E 測試

跨頁流程與 jsdom 測不到的瀏覽器行為（定位權限、IndexedDB、斷網重送、長時間計時）用 Playwright，指令為 `npm run test:e2e`。

- **必須**：測試放在 `e2e/`，檔名加 `.test`；共用輔助放在 `e2e/helpers/`。Vitest 不會跑這個資料夾。
- **必須**：測試名稱和元件測試一樣以 AC 編號開頭。同一列 AC 已有元件測試時，E2E 只補 jsdom 測不到的部分。
- **必須**：後端連共用 dev 專案，需要 `.env.test.local`（同 `npm run test:db`，見 `.env.test.example`）。測試帳號用 `e2e/helpers/auth.ts` 的 `testUser`（已建立角色資料），每個測試建立自己的帳號、結束時刪除，斷言只看自己帳號的資料。
- **必須**：只在本機執行，不進 CI。改到 GPS 即時紀錄（定位來源、紀錄中畫面、暫停與結束判斷）的 PR，開 PR 前必須在本機跑過 `npm run test:e2e`，並在 PR 描述寫上結果。
- **建議**：定位權限與瀏覽器定位 API 用 `walkRoute`（`e2e/helpers/geolocation.ts`，以 `setGeolocation` 逐點送出）；閒置、暫停、爬升、長時間等需要高度、速度或時間戳記的案例，用 App 內建的 GPX 重播加 `page.clock` 快轉（#82 完成後加入）。
- **建議**：查詢元素和元件測試一樣用 `getByRole`、`getByLabel`，不依賴 class 或 DOM 結構。
- 測試預設跑兩個專案：Chromium（Pixel 7）與 WebKit（iPhone 14）。第一次執行前用 `npx playwright install chromium webkit` 安裝瀏覽器；只跑一個時加 `--project=chromium`。失敗時的追蹤檔用 `npx playwright show-report` 查看。

## 效能

- **建議**：先求正確、好讀；`useMemo`、`useCallback`、`React.memo` 等到量測出效能問題再加。
- **必須**：列表的 `key` 用資料的 `id`，不用陣列索引。
- **建議**：頁面元件用 `React.lazy` 依路由分割載入。

## 無障礙

規格要求 WCAG 2.1 AA（NFR-COM-06）與減少動態（NFR-COM-07）：

- **必須**：能點的東西用 `<button>` 或 `<a>`，不要在 `<div>` 上綁 `onClick`。
- **必須**：圖片與純圖示按鈕要有替代文字或 `aria-label`。
- **必須**：狀態不只靠顏色表示，例如異常區段除了灰色還要有文字說明。
- **必須**：動畫在 `prefers-reduced-motion` 時改為淡入或直接顯示。
