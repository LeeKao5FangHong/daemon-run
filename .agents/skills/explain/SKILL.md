---
name: explain
description: 'Explain how one specific behavior of this project actually works: the flow, where the data ends up, and the evidence, optionally by running it for real against the local Supabase database. Use when the user asks how something works, what happens when a user does X, where some data is stored, who writes a table, or asks to run a flow locally to see it. Read-only on the codebase: it does not fix, refactor, or write docs.'
argument-hint: '[想了解的流程或細節]'
---

回答「這件事實際上怎麼運作」。只解釋，不改程式、不改規格、不產生文件。每個結論都要有佐證，跑得起來的就實際跑一次。

本檔提到的 `trace.mjs` 在本 skill 的 `scripts/` 內：Claude Code 是 `.claude/skills/explain/scripts/`，Codex 是 `.agents/skills/explain/scripts/`。

## 步驟

### 1. 確認問題

- 用一句話寫出要回答什麼，例如「新增運動後，荷包蛋存進哪些資料表」。範圍能合理判斷就直接做，不必先問。
- **先查前提成不成立。** 使用者問的功能可能還沒做、只有畫面，或規格寫了但程式沒有。前提不成立時，這就是答案的第一句。
- 一次問了兩件事（例如荷包蛋和鹹酥雞）就分開查、分開回答，不要假設兩者走同一條路。

### 2. 找規格

讀 `docs/specs/INDEX.md`，只打開相關的檔案，記下 FR／AC 編號與預期結果。實際跑的時候，優先重現現成的 AC。

### 3. 從入口追到資料表

順著實際的呼叫走：畫面 → Hook → `api.http.ts` → `routes/` → `services/` → `_shared/` → 資料庫函式或資料表。記下每一步的檔案與行號。

容易看錯的地方：

- **`api.sample.ts` 是測試用的範例資料**，不是真的行為；真的走 `api.http.ts`。
- **資料庫函式會被後來的 migration 重新定義**。搜尋 migration 會找到舊版，目前生效的內容用 `trace.mjs func <函式>` 看。
- **不要找到一個寫入點就停**。用 `trace.mjs writers <資料表>` 列出全部，包含觸發器與測試工具。
- **註解、規格、畫面文字都只是說法**，和程式不一致時以執行結果為準，並把不一致寫進回答。

### 4. 實際跑一次

以下情況要跑：使用者要求、問題是「資料存在哪裡」、涉及觸發器或排程、讀程式無法確定，或第 3 步發現說法互相矛盾。純粹問概念或名詞時不必跑。

需要 Docker 與本機 Supabase。`check` 失敗時，照 `pr-local-test` skill 的「5c. 路線本機（Docker）」第 1 步啟動；沒有 Docker 就只用讀的回答，並說明沒有實際跑過。

```bash
node <scripts>/trace.mjs check      # 資料庫的 migration 要和目前分支一致
node <scripts>/trace.mjs user       # 建立測試帳號
node <scripts>/trace.mjs call POST /activities/manual '{"type":"walk","startedAt":<毫秒>,"elapsedSec":900}'
```

- `call` 執行真正的 API 程式，並比對前後所有資料表。**輸出的差異就是「資料存在哪裡」的答案**，也會抓到觸發器寫入、讀程式時漏掉的表。列數太多時加 `--tables=wallets,wallet_ledger` 只看相關的表。
- 路徑與欄位看 `supabase/functions/api/routes/` 和 `src/types/api/`。
- 除了正常情況，再跑一個最能說明規則的對照：重複送出、餘額不足、同一天第二筆。
- 要在畫面上操作時：先執行 `serve`（背景），再以環境變數 `API_PROXY_TARGET=http://127.0.0.1:54399` 執行 `npm run dev`；操作前 `snapshot`、操作後 `diff`。登入用 `.explain.local/user.json` 的帳號，不要在回答中寫出密碼。

限制：

- **只用本機資料庫**，不對 dev、verify 專案做任何寫入。
- **前置狀態一律用 API 造**（例如用 `PATCH /me/profile` 設定目標），不要直接寫資料表。直接寫會繞過觸發器與檢查，跑出來的結果不是產品的行為。
- 結果和規格不同時，先確認不是自己造資料的方式有問題，再說是產品的問題。
- 所有 worktree 共用同一組本機容器。`check` 顯示 migration 不一致時，`npx supabase migration up` 只補上還沒套用的；資料庫有多出來的 migration 時，要先問過使用者才能 `npx supabase db reset`。
- 需要改資料庫結構或函式才能模擬的情況（例如讓某一步失敗），先說明會改什麼，得到同意才做，做完還原。
- 結束時停掉自己啟動的 `serve` 與 `npm run dev`，執行 `trace.mjs cleanup` 刪除測試帳號。本機 Supabase 原本就在跑的不要停。

### 5. 回答

依這個順序寫，沒有內容的段落省略：

1. **直接回答**：兩三句話講完，前提不成立要在這裡說。
2. **流程**：編號步驟，每步一句話，附 `檔案:行號`。
3. **資料存在哪裡**：表格，欄位為資料表、存什麼、什麼時候寫入。
4. **實際跑的結果**：做了什麼操作、回應、哪些列變了。只貼相關的欄位，不貼整份輸出。
5. **和說法不一致的地方**：規格、註解、畫面文字與實際行為不同之處。只回報，不修。
6. **沒有確認的部分**：只讀過程式、沒有跑過的結論列在這裡。

佐證分三種，不要混在一起講：**規格寫的**（FR／AC 編號）、**程式寫的**（檔案:行號）、**實際跑出來的**（本機執行結果與程式版本）。

使用者追問就沿用同一個測試帳號繼續跑，等問完再 `cleanup`。

## 注意

- 解釋不進版控。使用者要留下筆記時，請他用自己的話寫，不要替他產生。
- 發現錯誤時，先回答完問題，再建議用 `create-issue` 開 issue，不要順手修改。
