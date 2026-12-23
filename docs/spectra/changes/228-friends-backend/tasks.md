## 1. 資料表與函式（migration）

- [x] 1.1 `profiles.last_seen_at`、通知類型加 `friend_nudge`、六張新資料表（`friendships`、`friend_blocks`、`friend_display_settings`、`friend_nudges`、`internal.friend_invites`、`internal.friend_invite_attempts`）全部開 RLS 且不給前端角色任何權限；驗證：在驗證用專案貼上 migration 沒有錯誤，且 `internal` 兩張表有開 RLS
- [x] 1.2 邀請碼與好友關係函式：`friend_invite_get/create/close/redeem`、`friend_remove`、`friend_block`、`friend_unblock`、`friend_set_remark`、`friend_set_favorite`；輸入邀請碼失敗回傳 `{ ok: false, reason }`（`invalid | self | already_friend | blocked_by_me | full | rate_limited`）而不是丟例外；驗證：在驗證用專案以兩個帳號產生並輸入邀請碼，得到 `ok: true` 且雙方列表互相出現
- [x] 1.3 讀取與催運動函式：`friend_list`、`friend_blocked_list`、`friend_nudge`、`friend_incoming_nudges_take`、`friend_display_get/save`、`friend_my_stats`、`touch_last_seen`；隱藏項目的欄位不出現在回傳；驗證：驗證用專案上催運動第一次回 `sent`、第二次回 `already_nudged`，對方收到一則「測試提醒你去運動！」的通知
- [x] 1.4 執行權限：所有新函式從 `public`、`anon` 收回，只給 `authenticated`、`service_role`；`internal` 輔助函式不給任何前端角色；驗證：migration 末段的 `revoke` 與 `grant` 清單與函式清單一一對應（人工逐條核對）

## 2. API 與錯誤碼

- [x] 2.1 `supabase/functions/api/services/friends.ts` 呼叫資料庫函式並轉換錯誤（`P0404` 轉 `not_found`、`22023` 轉 `invalid_request`、輸入邀請碼的原因轉成五個新錯誤碼）；`routes/friends.ts` 定義 16 條路由與 OpenAPI 說明並在 `app.ts` 註冊；驗證：`supabase/functions/api/openapi.test.ts` 的「每條路由都有說明」通過
- [x] 2.2 新增錯誤碼 `invite_invalid`、`invite_self`、`already_friend`、`blocked_by_me`、`friend_limit_reached`（前後端各一份）與 `friend_nudge` 通知類型、預設偏好；驗證：`npx tsc -b` 無錯誤
- [x] 2.3 `session.ts` 在登入檢查通過後 fire-and-forget 更新最後上線時間，失敗不影響原請求；驗證：既有 `session` 相關測試通過（`npx vitest run supabase/functions`）

## 3. 前端改接

- [x] 3.1 新增 `src/features/friend/api.http.ts`：16 個動作各對應一條路由，後端錯誤碼轉成畫面用的 `FriendError`（`invite_invalid`→`invalid`、`friend_limit_reached`→`full` 等），備註太長（`invalid_request`）轉 `remark_too_long`，其餘（含 `rate_limited`）原樣丟出 `ApiError`；驗證：`api.http.test.ts` 7 個測試通過（邀請碼流程、五種失敗原因、頻率限制、備註、找不到、催運動、列表）
- [x] 3.2 `friendApi` 改指向 `httpFriendApi`（用複本），`src/test/setup.ts` 讓元件測試預設仍用 `sampleFriendApi`；驗證：完整 `npx vitest run` 通過（177 個檔案、1575 個測試）

## 4. 資料庫測試與驗證專案

- [x] 4.1 撰寫 `supabase/tests/friends.test.ts`（資料庫測試，需要真的資料庫）
- [ ] 4.2 （目前被擋：驗證專案上有 PR #195 尚未合併的 migration `20261222050000` 到 `20261222070000`，等 #195 合併後再做）先清掉驗證專案上手動貼上的版本（清除語句見 PR 說明），再用 `npx supabase db push --remote --yes` 正式套用 migration；驗證：`db push` 沒有錯誤，`supabase migration list` 顯示本 migration 已套用 [after: 4.1]
- [x] 4.3 在驗證專案執行 `npx vitest run --config vitest.db.config.ts --mode verify supabase/tests/friends.test.ts`（資料庫是手動貼上 migration 的版本，因驗證專案有別人未合併的 migration，`db push` 被擋）；驗證：23 個測試全部通過（含 50 位好友上限、輸錯 10 次、最後上線時間、權限；之後上限改成 5 次，見 4.6）
- [x] 4.4 同一個碼第二次輸入、輸入自己的碼、封鎖移除好友與備註帶過去、備註設定與清除、連續輸錯後回 `rate_limited`，都已由 `friends.test.ts` 涵蓋並通過（見 4.3；上限改成 5 次後要重跑，見 4.6）
- [x] 4.6 輸錯邀請碼的上限由 10 次改成 5 次（migration 與測試已改）：在驗證專案更新 `friend_invite_redeem` 後重跑 `friends.test.ts`；驗證：連輸 5 次後第 6 次回 `rate_limited`，測試全部通過（23 個測試通過）
- [ ] 4.5 部署 `api` 到驗證專案（`npx supabase functions deploy api --use-api --remote=qsccqyhvgoxvnzhtsonk --yes`）並執行 `npm run smoke:api`；用 `npm run dev -- --mode verify` 在真實瀏覽器走一遍好友頁、加好友、催運動、個人狀態，手機寬度與電腦版都看；驗證：全流程沒有請求失敗，畫面與範例版一致 [after: 4.3]

## 5. 後續（不在這次完成）

- [x] 5.1 角色造型與服裝數量改接 #142 的角色資料表（`internal.friend_look` 讀 `character_looks`、`internal.friend_outfit_count` 數 `user_accessories`；migration 與資料庫測試已改）：在驗證專案更新函式後重跑 `friends.test.ts`；驗證：好友卡片回對方真實的造型與服裝數，沒存過造型是預設（驗證專案先手動貼上 `20261223030000` 角色系統；24 個測試通過）
- [ ] 5.2 清理排程：定期刪除過期的邀請碼輸入錯誤紀錄與已顯示的催運動紀錄（比照通知 90 天清除）；驗證：排程執行後舊資料被刪、新資料保留
- [ ] 5.3 規格同步：把上面的暫定項目補回 `docs/specs/09-friend/friend.md`（PR #223）；驗證：規格與本 change 的暫定清單一致
- [ ] 5.4 （可選）邀請碼改用 `pgcrypto` 的密碼學亂數；目前用 `random()`，有錯誤次數限制擋著，風險低
