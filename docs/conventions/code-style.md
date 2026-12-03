# 程式風格與自動檢查

格式交給 Prettier，錯誤交給 oxlint，型別交給 TypeScript。Code Review 不討論能被工具自動處理的事。

## 第一次設定

專案用 Vite 的 React + TypeScript 範本建立後：

1. 安裝格式化工具：`npm i -D prettier`（範本已內建 oxlint）。
2. 在 `package.json` 的 `scripts` 加上：

   ```json
   {
     "lint": "oxlint",
     "format": "prettier --write .",
     "format:check": "prettier --check .",
     "typecheck": "tsc -b"
   }
   ```

3. 安裝 `.vscode/extensions.json` 建議的擴充套件（VS Code 開啟專案時會提示）。
4. 在自己的 VS Code 設定開啟存檔自動格式化（`.vscode/settings.json` 不進版控，請各自設定）：

   ```json
   {
     "editor.formatOnSave": true,
     "editor.defaultFormatter": "esbenp.prettier-vscode",
     "typescript.preferences.importModuleSpecifier": "non-relative"
   }
   ```

5. 設定 `@/` 別名：`tsconfig.app.json` 的 `compilerOptions.paths` 加 `"@/*": ["./src/*"]`，`vite.config.ts` 的 `resolve.alias` 加 `'@': path.resolve(import.meta.dirname, 'src')`。

**開 PR 前必須通過**：`npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run build`。之後可以放進 CI 自動檢查。

## 格式（Prettier）

設定見 `.prettierrc.json`。重點：

| 項目     | 設定                            |
| -------- | ------------------------------- |
| 縮排     | 2 個空格                        |
| 每行長度 | 100 字元                        |
| 引號     | 單引號；JSX 屬性用雙引號        |
| 分號     | 加                              |
| 尾逗號   | 多行時都加                      |
| 換行字元 | LF（`.gitattributes` 也會強制） |

**不要手動調整格式**，也不要在 PR 裡混入只改格式的大量變動。如果要對既有檔案整批重新格式化，獨立開一個 PR。

## Lint（oxlint）

設定見 `.oxlintrc.json`。啟用 TypeScript、React（含 Hooks 規則）、jsx-a11y（無障礙）、import 規則。重點：

| 規則                         | 等級   | 原因                                                                 |
| ---------------------------- | ------ | -------------------------------------------------------------------- |
| correctness 類別             | error  | 幾乎一定是錯誤                                                       |
| suspicious 類別              | warn   | 很可能是錯誤                                                         |
| `typescript/no-explicit-any` | error  | 用 `unknown` 再收窄型別                                              |
| `eqeqeq`                     | error  | 一律用 `===`                                                         |
| `no-console`                 | warn   | 除錯用的 `console.log` 不要留到 PR；需要記錄錯誤時用 `console.error` |
| `import/no-cycle`            | error  | 避免功能之間互相引用                                                 |
| `react/jsx-key`              | error  | 列表必須有穩定的 key                                                 |
| jsx-a11y                     | 依類別 | 規格要求 WCAG 2.1 AA（NFR-COM-06）                                   |

**關閉規則**：只能針對單行，並寫明原因：

```ts
// oxlint-disable-next-line typescript/no-explicit-any -- 第三方套件沒有型別
```

不要關閉整個檔案的檢查。

## TypeScript

- **必須**：`strict: true`（Vite 範本預設已開）。
- **必須**：不使用 `any`；不確定的資料用 `unknown`，經過驗證（例如 Zod）後再轉成正確型別。
- **必須**：不使用非空斷言 `!`，除非能在註解說明為什麼一定有值。
- **建議**：物件形狀用 `type`；需要被 `extends` 時才用 `interface`。團隊統一用 `type` 即可。
- **建議**：函式參數超過 3 個時改用物件參數。
- **建議**：對外的函式寫出回傳型別；元件不必寫（`function X(props: XProps)` 即可）。
- **必須**：型別只用來描述型別時，用 `import type { Activity } from '@/types'`。

## 其他

- **必須**：介面文字不寫死在元件，放在 `src/locales/zh-TW.ts`（NFR-COM-11）。
- **必須**：數值單位與時間的處理照 [資料規範](../specs/shared/data-conventions.md)：內部一律公制與 UTC，只在顯示時換算。
- **建議**：註解寫「為什麼」，不寫「做了什麼」。引用規格時寫編號，例如 `// FR-KCAL-02：速度區間含下限`。
- **必須**：不提交被註解掉的程式碼；不要的就刪掉，git 有紀錄。
- **建議**：`TODO` 註解附上負責人或 Issue 編號：`// TODO(#12): 改用 GPS 即時紀錄`。
