---
id: glossary
title: 詞彙表
module: shared
covers: []
depends_on: []
status: draft
---

# 詞彙表

規格書中出現的名詞。英文／程式名稱欄是資料模型、元件或參數使用的名稱，寫程式時照用。

## 運動紀錄

| 名詞 | 英文／程式名稱 | 說明 |
| --- | --- | --- |
| 運動紀錄 | Activity | 一次健走、跑步或騎車的完整紀錄 |
| 活動類型 | type：walk / run / ride | 健走、跑步、自行車；可編輯，改後重算 |
| 紀錄來源 | source：web_gps / gpx / fit / healthkit / manual | 紀錄是怎麼產生的 |
| GPX | GPX | 通用的軌跡檔格式，多數運動 App 可匯出 |
| FIT | FIT | Garmin 等裝置使用的運動檔格式 |
| 軌跡點 | TrackPoint | 一個時間點的座標、高度、速度與精度 |
| 計算區段 | Segment | 依時間切出的小段，熱量與努力值以區段為單位計算後加總 |
| 區段狀態 | counted / idle / over_speed | 計入、閒置、超速；只有 counted 計入熱量與努力值 |
| 閒置偵測 | idle detection | 速度持續低於門檻時判定為閒置，不計入移動時間 |
| 最短紀錄 | minimum duration | 未滿 10 分鐘的紀錄不保留 |
| 紀錄狀態 | status：recording / ended / computed | 紀錄中、已結束、已計算 |
| 結果畫面 | ActivityResultPage | 紀錄結束、計算完成後顯示的摘要畫面 |
| 總時間／移動時間 | elapsedSec / movingSec | 從開始到結束的時間；扣掉閒置與暫停的時間 |
| 配速 | pace | 每公里花費的時間，健走與跑步顯示 |
| 速度 | speed（speedMps） | 自行車顯示 km/h；內部存 m/s |
| 爬升 | ascentM | 濾波後的累計上升高度（公尺） |
| 當地日期 | localDate | 依開始時間與使用者時區得出的日期，決定紀錄歸在哪一天 |

## 熱量與努力值

| 名詞 | 英文／程式名稱 | 說明 |
| --- | --- | --- |
| 消耗熱量 | kcal | 前台核心指標，MET × 體重（kg）× 小時數 |
| 代謝當量 | MET | 運動強度相對靜止的倍數，依活動類型與速度區間查表 |
| 熱量計算 | kcalByMet | 以 MET 計算熱量的函式 |
| 努力值 | effort | 只存在後台的運動量指標，供之後遊戲化使用，前台不顯示 |
| 強度係數 | coef | 努力值依活動類型與速度區間的係數 |
| 爬升加成 | ascentBonus | 每爬升 10 公尺加 1 點努力值 |
| 每日軟上限 | daily soft cap | 單日努力值超過 150 的部分減半計入 |
| 計算快照 | EffortSnapshot | 一次計算的結果與使用的參數版本；重算產生新快照，不覆蓋 |
| 參數版本 | ParamSet | 所有可調計算參數的一個版本，見 [data-conventions.md](data-conventions.md) |
| 重算 | recompute | 編修或參數改版後重新計算，產生新快照 |
| 每日彙總 | DailySummary | 以（userId, localDate）彙總的當日距離、時間、熱量等 |

## 查閱與編修

| 名詞 | 英文／程式名稱 | 說明 |
| --- | --- | --- |
| 歷史列表 | HistoryPage | 依日期列出紀錄，可篩選與切換月曆 |
| 紀錄詳情 | ActivityDetailPage | 單筆紀錄的地圖、數據與圖表 |
| 趨勢分析 | TrendsPage | 依週、月、年統計的圖表 |
| 總量指標 | totals | 次數、距離、時間、熱量 |
| 個人紀錄 | personal record | 各活動類型的最遠、最久、最快等最佳成績 |
| 每週目標 | weeklyGoalCount | 每週運動 N 次的目標（設計方式待討論） |
| 連續週數 | streak | 連續達成每週目標的週數 |
| 循序漸進提醒 | ramp_up | 當週運動量比過去四週平均多太多時的提醒 |
| 編修紀錄 | ActivityEdit | 每次編修的欄位、前後值與時間 |
| 編修時間 | editedAt | 最近一次編修的時間，詳情頁顯示「已編修」 |
| 裁切 | trim | 剪掉紀錄頭尾，可還原 |
| 隱藏 | hidden | 紀錄不顯示、不計入統計與徽章，可取消隱藏 |
| 刪除 | deletedAt | 軟刪除時間，期限內可復原 |

## 會員與通知

| 名詞 | 英文／程式名稱 | 說明 |
| --- | --- | --- |
| 驗證信 | verify email | 註冊或變更 Email 後寄出，點擊後完成驗證 |
| 重設密碼連結 | reset link | 一次性、有時效的連結 |
| 登入鎖定 | lockout | 連續登入失敗後暫時鎖定 |
| 待刪除帳號 | deletionRequestedAt | 申請刪除帳號的時間，緩衝期內可取消 |
| 單位制 | unitSystem：metric / imperial | 顯示用單位；內部一律公制 |
| 通知中心 | NotificationCenterPage | App 內通知列表 |
| 通知管道 | channels：in_app / email | App 內與 Email；不做推播 |
| 勿擾時段 | quietStart / quietEnd | 期間的提醒類通知延後發送 |
| 帳號安全通知 | account_security | 新裝置登入、密碼或 Email 變更等，不可關閉 |
| 每週摘要 | weekly_summary | 每週一寄出上週的運動摘要 |
| 取消訂閱 | unsubscribe | Email 中免登入的一鍵退訂 |

## 徽章

| 名詞 | 英文／程式名稱 | 說明 |
| --- | --- | --- |
| 徽章 | Badge | 達成指定條件後自動取得的成就 |
| 次數累積 | count | 累計指標達到門檻 |
| 連續達成 | streak | 連續多個區間達成條件 |
| 期間限定 | limited | 只計算活動期間內的紀錄，到期自動上下架 |
| 進度 | progress | 目前累計值，說明卡顯示「98 / 100」 |
| 發放／撤銷 | grant / revoke | 給予或收回徽章，都會寫入 BadgeGrantLog |

## 文件用語

| 名詞 | 英文／程式名稱 | 說明 |
| --- | --- | --- |
| 功能需求 | FR | 系統要做什麼 |
| 非功能需求 | NFR | 效能、安全、相容性等品質要求；共用的編號為 NFR-COM-xx |
| 驗收條件 | AC | 以前提、操作、預期結果描述的驗收情境，測試以此為準 |
| MVP | MVP | 第一版必須完成的範圍 |
| 後續版本／第二階段 | 後續 | MVP 之後再做，例如分享與匯出 |
| p95 / p75 | percentile | 95%（75%）的請求或使用者在此數值內 |
| Hook | useX | React 自訂 Hook，封裝資料取得與狀態 |
