# 命名與資料夾結構

## 資料夾結構

以功能分資料夾，對應規格書的模組。同一個功能的元件、Hook、API、型別放在一起，改一個功能時不必在整個專案裡找檔案。

```
src/
├─ app/                  # 進入點與全域設定
│  ├─ App.tsx
│  ├─ router.tsx         # 所有路由集中在這裡；新增頁面時 vercel.json 也要加
│  └─ providers.tsx      # AuthProvider、QueryClientProvider 等
├─ features/             # 依模組分資料夾，名稱用模組代碼
│  ├─ user/
│  │  ├─ components/     # 只有這個功能用的元件（含 XxxPage）
│  │  ├─ hooks/          # 只有這個功能用的 Hook
│  │  ├─ api.ts          # API 介面、型別，以及目前使用的實作
│  │  ├─ api.http.ts     # API 的實作：透過 lib/apiClient.ts 呼叫 /api/v1
│  │  ├─ schemas.ts      # 表單與 API 資料的驗證規則
│  │  ├─ types.ts        # 這個功能自己的型別
│  │  └─ index.ts        # 對外公開的項目（唯一入口）
│  ├─ record/
│  └─ …
├─ assets/               # 圖片素材（用 import 引用）；圖示寫成 components/ 裡的元件
├─ components/           # 兩個以上功能共用的元件（FormField、EmptyState…）
├─ hooks/                # 共用 Hook（useUnits…）
├─ lib/                  # 與 React 無關的工具：Supabase client、登入、單位換算、日期格式
├─ types/                # 共用的資料模型型別（Activity、User…）與跨功能共用的 Zod schema（enums.ts、api/）
├─ locales/              # 介面文字（zh-TW.ts）
├─ styles/               # Tailwind 進入點與設計變數（index.css）
├─ test/                 # 測試共用設定（setup.ts）
└─ main.tsx
```

**規格模組對應**

資料夾名稱與 issue、標籤、commit scope 的模組代碼相同（見 [issue.md](issue.md) 第 3 節）。

| 規格                                          | features 資料夾 |
| --------------------------------------------- | --------------- |
| 01 會員：註冊與登入、個人資料與偏好、帳號管理 | `user/`         |
| 02 運動紀錄：紀錄方式與狀態、消耗熱量         | `record/`       |
| 03 紀錄查閱：歷史列表與詳情、趨勢分析         | `history/`      |
| 04 紀錄編修                                   | `edit/`         |
| 05 通知                                       | `notify/`       |
| 06 徽章                                       | `badge/`        |

`common` 沒有 features 資料夾，共用的程式放在 `components/`、`hooks/`、`lib/`。努力值只在後端計算，前端沒有對應資料夾。

**規則**

- **必須**：功能之間只能從對方的 `index.ts` 引用，不能深入引用內部檔案。
  - 可以：`import { useAuth } from '@/features/user'`
  - 不行：`import { useAuth } from '@/features/user/hooks/useAuth'`
- **建議**：一個模組的元件變多時，在 `components/` 底下依子功能再分資料夾（例如 `user/components/auth/`、`user/components/profile/`）。
- **必須**：`components/`、`hooks/`、`lib/` 不能引用 `features/`。共用層不依賴功能層。
- **建議**：一開始放在功能資料夾；等第二個功能也需要時，再搬到 `components/` 或 `hooks/`。
- **必須**：一律用 `@/` 別名代表 `src/`，不寫 `../../../`。同一資料夾內可用 `./`。

## 檔名

| 種類           | 規則                     | 範例                                           |
| -------------- | ------------------------ | ---------------------------------------------- |
| 元件           | PascalCase，與元件同名   | `ActivityListItem.tsx`                         |
| 頁面元件       | PascalCase，結尾 `Page`  | `HistoryPage.tsx`                              |
| Hook           | camelCase，開頭 `use`    | `useActivities.ts`                             |
| 其他 TS 檔     | camelCase                | `formatPace.ts`、`apiClient.ts`                |
| 功能內固定檔名 | 小寫                     | `api.ts`、`types.ts`、`schemas.ts`、`index.ts` |
| API 實作       | `api.<後端>.ts`          | `api.http.ts`                                  |
| 資料夾         | kebab-case               | `weekly-summary/`                              |
| 測試           | 與被測檔同名，加 `.test` | `formatPace.test.ts`                           |

一個檔案只放一個對外的元件。只在該元件內使用的小元件可以寫在同一檔，不要 export。

## 程式命名

| 種類                     | 規則                                       | 範例                                            |
| ------------------------ | ------------------------------------------ | ----------------------------------------------- |
| 元件、型別、介面         | PascalCase                                 | `BadgeCard`、`Activity`                         |
| 型別                     | 不加 `I`、`T` 前綴                         | `User`，不寫 `IUser`                            |
| 變數、函式               | camelCase                                  | `weeklyGoalCount`                               |
| 常數（模組層級、不會變） | UPPER_SNAKE_CASE                           | `MIN_DURATION_SEC`                              |
| 布林值                   | `is`、`has`、`can`、`should` 開頭          | `isHidden`、`hasTrack`                          |
| 事件處理函式             | 元件內用 `handle` 開頭，props 用 `on` 開頭 | `handleSubmit` 傳給 `onSubmit`                  |
| 自訂 Hook                | `use` 開頭，回傳物件                       | `const { data, isLoading } = useActivities()`   |
| 列舉值                   | 用字串聯合型別，不用 `enum`                | `type ActivityType = 'walk' \| 'run' \| 'ride'` |

**與規格一致**

- **必須**：資料模型、元件、Hook 的名稱照規格書（`docs/specs`）的資料模型表與元件表。規格沒寫到的，再依上面的規則命名。
- **必須**：帶單位的數值在名稱寫出單位，與 [資料規範](../specs/shared/data-conventions.md) 一致：`distanceM`、`movingSec`、`speedMps`、`weightKg`。
- **必須**：時間存 epoch 毫秒時，名稱用 `At` 結尾：`createdAt`、`editedAt`。
- 名詞的英文對照查 [詞彙表](../specs/shared/glossary.md)。

## Export

- **必須**：使用具名 export，不用 `export default`。改名時編輯器能一起改，搜尋也找得到。
- 唯一例外：`React.lazy()` 需要 default export 時，在路由檔用 `.then((m) => ({ default: m.HistoryPage }))` 轉換，不改元件本身。
