---
id: api-errors
title: API 錯誤代碼
module: shared
covers: []
depends_on: [nfr-common.md]
status: draft
---

# API 錯誤代碼

API 失敗時回傳 HTTP 狀態碼與 `{ "error": { "code": string } }`。前端依 `code` 換成給使用者看的訊息，畫面不顯示代碼本身（NFR-COM-08）。程式中的清單在 `src/types/api/errors.ts`，新增或移除代碼時兩邊一起改。

## 紀錄

| 代碼               | HTTP | 情況                                                   | 對應需求                     |
| ------------------ | ---- | ------------------------------------------------------ | ---------------------------- |
| duration_too_short | 422  | 新增或修改後的紀錄未滿 10 分鐘                         | FR-REC-04、FR-EDIT-04        |
| invalid_file_type  | 422  | 上傳的不是 GPX                                         | FR-REC-02、NFR-REC-03        |
| invalid_gpx        | 422  | GPX 毀損，或含外部實體參照                             | NFR-REC-03                   |
| file_too_large     | 413  | 檔案超過 20 MB                                         | FR-REC-02                    |
| possible_duplicate | 409  | 匯入的紀錄與既有紀錄時間重疊，使用者尚未確認仍要匯入   | FR-REC-03                    |
| field_read_only    | 422  | 修改 GPS 或匯入紀錄的開始時間、時長、距離或爬升        | FR-EDIT-02                   |
| conflict           | 409  | 依據的紀錄版本已過期，其他分頁或裝置已先修改           | NFR-EDIT-02                  |
| not_found          | 404  | 紀錄不存在、不屬於本人，或刪除已滿 30 天；三者不作區分 | NFR-COM-02、FR-EDIT-08       |

## 會員

| 代碼                | HTTP | 情況                                                               | 對應需求                |
| ------------------- | ---- | ------------------------------------------------------------------ | ----------------------- |
| unauthorized        | 401  | 沒有登入，或登入狀態已過期                                         | FR-AUTH-07              |
| invalid_credentials | 401  | 登入時信箱或密碼不正確；不區分是哪一個                             | FR-AUTH-06、NFR-AUTH-02 |
| account_locked      | 429  | 連續 5 次登入失敗，15 分鐘內不能登入                               | NFR-AUTH-03             |
| email_taken         | 409  | 註冊第一步送出的信箱已有帳號                                       | FR-AUTH-04、AC-AUTH-03  |
| invalid_password    | 401  | 修改密碼或刪除帳號時，目前密碼輸入錯誤                             | NFR-ACC-01              |
| captcha_failed      | 400  | 註冊、重寄驗證信、登入或申請忘記密碼驗證碼時，缺少機器人驗證結果或驗證沒通過；不寄信、不計入登入鎖定次數 | NFR-AUTH-07、AC-AUTH-21 |
| terms_outdated      | 409  | 送出同意的條款版本不是目前版本；不記錄同意                         | FR-CONS-09、AC-CONS-10  |
| reset_link_invalid  | 410  | 重設密碼連結已過期或已使用。忘記密碼改為驗證碼後由新的代碼取代，見下方「待補」 | FR-AUTH-09              |

## 共用

| 代碼            | HTTP | 情況                                                                         | 對應需求 |
| --------------- | ---- | ---------------------------------------------------------------------------- | -------- |
| invalid_request | 400  | 請求格式錯誤、缺少必填欄位或超出範圍；前端表單已先驗證，正常操作不會出現     | —        |
| csrf_rejected   | 403  | 用 Cookie 登入的寫入請求缺少 `X-Requested-With` 標頭                         | —        |
| rate_limited    | 429  | 請求太頻繁，被頻率限制擋下；不算密碼錯誤，也不計入登入鎖定次數。登入後的 API 超過每分鐘上限時回這個代碼，並帶 `Retry-After` 標頭（秒） | NFR-COM-13 |

## 待補

- 忘記密碼的 6 位數驗證碼（FR-AUTH-09、AC-AUTH-12、15、16）需要的代碼：驗證碼錯誤（回傳剩餘次數）、驗證碼已失效（過期、已用過或已輸錯 3 次）、重新發送未滿 60 秒。名稱與 HTTP 狀態碼在 #64 決定後補進上表，並移除 `reset_link_invalid`。
