# 元件、狀態與 API 寫法

## 建議套件

規格中的 Hook（`useActivities`、`useAuth` 等）與表單驗證需求，搭配以下套件最省事。**全部待團隊確認**，確認後把狀態改為「採用」。

| 用途                               | 建議                             | 狀態   |
| ---------------------------------- | -------------------------------- | ------ |
| 路由                               | React Router                     | 待確認 |
| 伺服器資料（取得、快取、重新整理） | TanStack Query                   | 待確認 |
| 表單                               | React Hook Form                  | 待確認 |
| 資料驗證（表單、API 回應）         | Zod                              | 待確認 |
| 圖表                               | Recharts（規格的趨勢分析有提到） | 待確認 |
| 樣式                               | —                                | 待討論 |

新增其他套件前先在團隊群組提出，說明用途與替代方案。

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

分三層，元件只碰最上層的 Hook：

```
元件  →  Hook（features/x/hooks/）  →  API 函式（features/x/api.ts）  →  apiClient（lib/）
```

1. **`lib/apiClient.ts`**：唯一直接發出請求的地方，處理 base URL、帶入登入憑證、把錯誤轉成統一格式。之後若改用 Supabase，只需要換這一層與 `api.ts`。
2. **`features/x/api.ts`**：每個後端操作一個函式，輸入輸出都有型別。

   ```ts
   export async function getActivities(params: GetActivitiesParams): Promise<ActivityPage> {
     const data = await apiClient.get('/activities', { params });
     return activityPageSchema.parse(data);
   }
   ```

3. **`features/x/hooks/`**：用 TanStack Query 包裝，名稱照規格元件表（`useActivities`、`useUpdateActivity`）。

**規則**

- **必須**：元件裡不直接寫 `fetch`、`axios` 或 Supabase 呼叫。
- **必須**：Query key 集中在各功能的 `queryKeys`，不在元件裡手寫字串陣列：

  ```ts
  export const activityKeys = {
    all: ['activities'] as const,
    list: (filters: ActivityFilters) => ['activities', 'list', filters] as const,
    detail: (id: string) => ['activities', 'detail', id] as const,
  };
  ```

- **必須**：編輯、刪除成功後讓相關的 Query 失效重新取得。編修紀錄會影響列表、詳情、趨勢、徽章（FR-EDIT-06），這些 key 都要失效。
- **建議**：API 回應用 Zod 驗證，型別從 schema 推導（`z.infer`），避免型別和實際資料不一致。
- **必須**：前端不計算熱量、努力值等需要「可重現」的數字，以 API 回傳為準（NFR-KCAL-01）。前端只做顯示用的換算（單位、配速格式）。

## 表單

- **建議**：驗證規則寫在 `features/x/schemas.ts`，表單與 API 共用同一份 schema。
- **必須**：驗證範圍照規格的 FR，例如體重 20–300 kg（FR-AUTH-05）。錯誤訊息放在 `locales`。
- **必須**：送出中停用送出按鈕，避免重複送出（規格的 `SubmitButton`）。
- **必須**：錯誤訊息與欄位關聯（`aria-describedby`），符合 NFR-COM-06。

## 載入與錯誤

依 [NFR-COM-08](../specs/shared/nfr-common.md)：

- **必須**：載入超過 300 ms 顯示骨架或載入中；不要讓畫面空白。
- **必須**：錯誤以一般用語說明並提供重試，不顯示錯誤碼或英文例外訊息給使用者。
- **必須**：`apiClient` 把錯誤轉成統一的 `ApiError`（含 `status` 與給使用者看的訊息 key），元件只處理這一種錯誤。
- **必須**：404 顯示「找不到」頁面，不透露資源是否屬於別人（NFR-COM-02）。
- **建議**：在 `app/` 放一個最外層的 Error Boundary，避免單一元件錯誤讓整頁白屏。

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
