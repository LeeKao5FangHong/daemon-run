## 1. 資料與格式

- [x] 1.1 依「ApiError 原樣取自 PR #55」放入 `src/lib/apiError.ts` 與其測試。完成條件：兩個檔案與 `origin/build/21-supabase-schema` 的版本 `git diff` 無差異，`npm run test` 通過。
- [x] 1.2 依「顯示格式集中在 lib」提供熱量、距離、配速、速度、日期與起訖時間（依「時區依瀏覽器」）的格式函式 `src/lib/formatActivity.ts`，行為符合 design 的「顯示格式」表，沒有資料回傳 null。完成條件：`formatActivity.test.ts` 逐列驗證表中例子，並涵蓋 null、平均速度 0、配速進位到整分鐘，以及指定時區參數與不指定（用執行環境時區）兩種結果。（AC-HIST-01）
- [x] 1.3 依「游標分頁的資料介面」與「資料介面與範例資料實作」定義 `ActivityApi`、`ActivitySummary`（含標題、心情）、`Tag`、`activityKeys`、`useActivities`、`useTags` 並匯出 `activityApi`。完成條件：`api.sample.test.ts` 驗證排序新到舊、第一批 20 筆與第二批 5 筆、類型過濾、標籤任一符合、類型與標籤同時符合、預設不含隱藏紀錄；`npm run typecheck` 通過。（AC-HIST-01、AC-HIST-02、AC-HIST-03） [after: 1.1]

## 2. 歷史列表頁

- [x] 2.1 滿足「History list shows records newest first」，依「元件分工」與「紀錄卡內容依設計稿」：`/history` 以 `React.lazy` 載入 `HistoryPage`，`ActivityList`／`ActivityListItem` 依左右兩區版面顯示標題、熱量（kcal）與配速或速度（在類型上方、字級顏色同類型、以「｜」分隔、整行透明度 70%）、類型、日期與起訖時間、距離（左側分隔線透明度 30%）與「詳細 ›」，沒有資料顯示「—」，整張卡片連到 `/history/:activityId`，導覽列與選單出現「運動紀錄」，文字都在 `zhTW`。完成條件：`HistoryPage.test.tsx` 驗證 spec 範例的顯示值、順序與連結網址。（AC-HIST-01） [after: 1.2, 1.3]
- [x] 2.2 滿足「History list loads in batches of 20」，依「捲到底用 IntersectionObserver」：先顯示 20 筆，觀察點進入畫面時載入下一批，沒有下一批時不再請求。完成條件：以 AC-HIST-01 開頭的測試驗證 25 筆時先 20 筆、捲到底後 25 筆、請求次數 2。（AC-HIST-01） [after: 2.1]
- [x] 2.3 滿足「History list filters by activity type」，依「篩選條件放在網址」：`ActivityTypeFilter` 四個選項，選中者有勾選圖示與 `aria-pressed`；網址帶 `type` 時直接套用，無法辨識的值視為全部。完成條件：以 AC-HIST-02 開頭的測試驗證篩選「跑步」只剩跑步紀錄。（AC-HIST-02） [after: 2.2]
- [x] 2.4 滿足「History list shows title and mood but no tags」：每筆紀錄顯示標題（一行截斷）與心情圖示及文字替代，不顯示標籤；沒有心情時該處不顯示。完成條件：以 AC-HIST-06 開頭的測試驗證列表顯示「黃昏的跑步」與開心，且卡片內沒有「晨跑」。（AC-HIST-06） [after: 2.3]
- [x] 2.5 滿足「History list filters by tags」，依「標籤篩選的資料來源」：`TagFilter` 可多選並與類型篩選並用，狀態存於網址；沒有標籤時整區不顯示；標籤清單載入失敗可重試且列表照常顯示。完成條件：以 AC-HIST-05 開頭的測試驗證先 2 筆、加選後 3 筆，另測載入失敗。（AC-HIST-05） [after: 2.4]
- [x] 2.6 滿足「Hidden records are shown only on request」：`ShowHiddenToggle` 預設關閉，打開後隱藏紀錄出現並帶「已隱藏」文字標籤，狀態存於網址。完成條件：以 AC-HIST-03 開頭的測試驗證開關前後。（AC-HIST-03） [after: 2.5]
- [x] 2.7 滿足「Empty history offers to add a record」：未篩選類型與標籤且沒有紀錄時顯示空狀態與「新增紀錄」（到 `/record/new` 暫時頁面）；有篩選且沒有結果時依「篩選無結果的畫面」顯示吉祥物、「查無符合的紀錄」、「換個關鍵字，或調整篩選條件試試看」與「清除條件」，按下後清掉類型與標籤。完成條件：以 AC-HIST-04 開頭的測試，加一個篩選無結果的測試。（AC-HIST-04） [after: 2.6]
- [x] 2.8 滿足「Loading and failures are communicated」：首批與下一批的載入中、失敗與重試符合 design 的狀態表。完成條件：以 NFR-COM-08 開頭的測試驗證首批重試，以及下一批失敗時前 20 筆仍在、按重試後再次請求。 [after: 2.7]

## 3. 檢查

- [x] 3.1 檢查 NFR-COM-05、06、10、11：在瀏覽器以 360 px 與 1024 px 開啟 `/history`，沒有水平捲軸；篩選、開關、紀錄連結可用鍵盤操作且焦點可見；選中與隱藏狀態不只靠顏色；日期時間以瀏覽器時區、數值以公制顯示；心情與標籤篩選的選中狀態有文字或圖示；元件內沒有寫死的介面文字。完成條件：人工檢查並附截圖。 [after: 2.8]
- [x] 3.2 `npm run lint`、`npm run format:check`（排除 `.agents/skills/design-spec/`）、`npm run typecheck`、`npm run test`、`npm run build` 全部通過。（AC-HIST-01、AC-HIST-02、AC-HIST-03、AC-HIST-04、AC-HIST-05、AC-HIST-06） [after: 3.1]
- [x] 3.3 準備 PR 描述草稿，寫明本變更預設 PR #53 會合併、使用範例資料、`Refs #33`，並把熱量那行的對比與「kcal」用詞列為待團隊確認。完成條件：人工檢查草稿含這四點；是否開 PR 由使用者決定。 [after: 3.2]

## 4. 依設計稿改頁首並加入圖鑑檢視

範圍變更：2.3、2.5、2.6 當時完成的篩選操作介面依「篩選控制項移出本頁」撤下，紀錄保留如上。

- [x] 4.1 依「篩選控制項移出本頁」撤下類型、標籤與「顯示已隱藏」控制項及其元件，網址參數仍影響顯示結果。完成條件：測試驗證頁面沒有這些控制項、網址帶 `type`、`tag`、`hidden=1` 時依條件顯示，`npm run test` 通過。 [after: 3.3]
- [x] 4.2 滿足「History page header stays in place」，依「固定頁首依設計稿」：新頁首、早晨漸層、固定不捲動，手機版不顯示 App 頁首，停用尚未實作的控制項。完成條件：以 NFR-COM-05 開頭的測試驗證「建立」前往新增頁與停用的控制項；`AppShell` 測試驗證頁面自帶頁首時不重複標題。 [after: 4.1]
- [x] 4.3 滿足「History list switches between list and grid」，依「清單與圖鑑檢視」：加入 `ViewModeToggle`、`ActivityGrid`、`ActivityCard`。完成條件：以 AC-HIST-07、AC-HIST-08 開頭的測試通過。 [after: 4.2]
- [x] 4.4 在瀏覽器以 360 px、390 px、1024 px 檢查清單與圖鑑沒有水平捲軸、捲動時頁首不動、鍵盤焦點可見；`npm run lint`、`format:check`（排除 `.agents/skills/design-spec/`）、`typecheck`、`test`、`build` 通過。完成條件：全部通過並附截圖。 [after: 4.3]
- [x] 4.5 更新 PR 描述草稿：寫明預設 #53 與 #57、移出的需求、停用的控制項與待確認事項。完成條件：人工檢查草稿含這四點。 [after: 4.4]

## 5. 頁首下緣、搜尋輸入與切換圖示

- [x] 5.1 依「頁首下緣、搜尋欄與切換圖示」：移除按鈕下方的底色、搜尋欄可輸入、切換圖示隨檢視改變。完成條件：測試驗證搜尋欄可輸入且不影響紀錄、清單顯示格狀圖示而圖鑑顯示三線圖示；在瀏覽器確認紀錄從按鈕下方捲過；`lint`、`typecheck`、`test`、`build` 通過。 [after: 4.5]

## 6. 滑到底的提示與回彈

- [x] 6.1 滿足「Reaching the bottom is acknowledged with a rebound」，依「滑到底的提示與回彈」：底部提示與向上箭頭、回彈動畫、停留後載入下一批、觸控上拉彈回。完成條件：測試驗證提示文字與箭頭、停留前不要求下一批而停留後要求、沒有下一批時無提示、上拉位移與放開歸位、減少動態效果時不位移；在瀏覽器確認；`lint`、`format:check`（排除 `.agents/skills/design-spec/`）、`typecheck`、`test`、`build` 通過。 [after: 5.1]

## 7. 向下箭頭、轉圈與重新載入

- [x] 7.1 滿足「Reaching the bottom is acknowledged with a rebound」與「Returning to the history list loads it again」，依「向下箭頭、轉圈與重新進入頁面」：向下箭頭只在往下滑時出現、滑完換轉圈後載入、回到列表從第一批重新載入。完成條件：測試驗證箭頭與轉圈的切換、手指拖曳中不載入、往上滑無箭頭、回首頁再進入重新請求第一批；在瀏覽器確認；`lint`、`format:check`（排除 `.agents/skills/design-spec/`）、`typecheck`、`test`、`build` 通過。 [after: 6.1]

## 8. 固定頁首、箭頭時間與排序

- [x] 8.1 依「只有紀錄區捲動、箭頭時間」：只有紀錄區捲動，到底後箭頭最多停約 300 ms。完成條件：測試驗證頁首不在捲動區內、持續滾輪時箭頭仍換成轉圈、手指拖曳中維持箭頭；在瀏覽器確認捲動時頁首與導覽列位置不變。 [after: 7.1]
- [x] 8.2 滿足「History list can be sorted」，依「排序選單」：資料介面與範例資料支援排序、網址保存、選單開合。完成條件：測試驗證七種排序、無數值排最後、選單選取與收起、切換檢視保留排序；`lint`、`format:check`（排除 `.agents/skills/design-spec/`）、`typecheck`、`test`、`build` 通過。 [after: 8.1]

## 9. 排序選項調整、選取與刪除

- [x] 9.1 依「排序選項調整」：選項為日期、熱量高、熱量低、速度快、速度慢。完成條件：測試驗證選單內容與預設顯示「日期」。 [after: 8.2]
- [x] 9.2 滿足「Records can be selected and deleted」，依「選取與批次刪除」。完成條件：測試驗證進出選取模式、遮罩、選中與取消、未選時刪除停用、確認後才刪除、取消與失敗保留選取、範例資料刪除後不再回傳；在瀏覽器確認；`lint`、`format:check`（排除 `.agents/skills/design-spec/`）、`typecheck`、`test`、`build` 通過。 [after: 9.1]

## 10. 選取模式外觀調整

- [x] 10.1 依「選取模式外觀調整」：未選中透明度 50%、「選取」位置不變、可按的「刪除」為紅字。完成條件：測試驗證未選中卡片為 50%；在瀏覽器以 360 px、390 px 量測「選取」進出模式的位置與大小相同；`lint`、`format:check`（排除 `.agents/skills/design-spec/`）、`typecheck`、`test`、`build` 通過。 [after: 9.2]

## 11. 依日期排序的兩個方向

- [x] 11.1 依「依日期排序的兩個方向」：選單為新到舊、舊到新、熱量高、熱量低、速度快、速度慢，預設新到舊。完成條件：測試驗證選單內容、預設標籤與舊到新的順序；`lint`、`format:check`（排除 `.agents/skills/design-spec/`）、`typecheck`、`test`、`build` 通過；在瀏覽器確認。 [after: 10.1]

## 12. 刪除後無法捲動

- [x] 12.1 依「刪除後無法捲動」：對話框在移除前關閉，刪除後焦點回到紀錄捲動區。完成條件：測試驗證 `close()` 呼叫時對話框仍在畫面上、刪除後捲動區取得焦點；在瀏覽器確認刪除後滾輪與 PageDown 都能捲動；`lint`、`format:check`（排除 `.agents/skills/design-spec/`）、`typecheck`、`test`、`build` 通過。 [after: 11.1]

## 13. 電腦版版面

- [x] 13.1 依「電腦版版面」：電腦版單排工具列、「顯示已隱藏」開關（改網址 `hidden`）、依日期分組標題（今天、昨天、日期；只在日期排序）、隱藏紀錄變淡且「已隱藏」標籤在類型旁。完成條件：測試驗證開關帶 `includeHidden: true`、分組標題文字、標籤位置；在 1280 px 瀏覽器與設計稿比對；`lint`、`format:check`（排除 `.agents/skills/design-spec/`）、`typecheck`、`test`、`build` 通過。 [after: 12.1]

## 14. 電腦版工具列與圖鑑分區調整

- [x] 14.1 依「電腦版工具列與圖鑑分區調整」：搜尋列寬度對齊卡片、按鈕移到第二排、拿掉「顯示已隱藏」、圖鑑分區（標題在上、由左到右、分隔線）、範例資料每天 3 筆。完成條件：測試驗證圖鑑分區結構與分隔線、頁面沒有 switch；在 1280 px 瀏覽器確認寬度；`lint`、`format:check`（排除 `.agents/skills/design-spec/`）、`typecheck`、`test`、`build` 通過。 [after: 13.1]

## 15. 圖鑑連續排列

- [x] 15.1 依「圖鑑分區改為連續排列」：圖鑑換日期不換行，標題在該日第一張卡上方，垂直分隔線（列首不畫）；圖鑑檢視的搜尋列加切換鈕寬度在所有寬度都等於一張卡。完成條件：測試驗證標題只在該日第一張卡、分隔線只在非列首的新日期卡；在 390 px 與 1280 px 瀏覽器量測寬度；`lint`、`format:check`（排除 `.agents/skills/design-spec/`）、`typecheck`、`test`、`build` 通過。 [after: 14.1]

## 16. 圖鑑間距與捲軸寬度

- [x] 16.1 依「圖鑑間距與捲軸寬度」：圖鑑欄間距 18 px、分隔線左右各 8 px；頁首依捲動區的捲軸寬度留白，搜尋列加切換鈕總寬度在有捲軸時仍等於一張卡。完成條件：測試驗證頁首外層右側留白等於捲軸寬度；在 1100 px 並加 15 px 捲軸的瀏覽器量測搜尋列左緣與卡片左緣、切換鈕右緣與卡片右緣各差不超過 1 px；`lint`、`format:check`（排除 `.agents/skills/design-spec/`）、`typecheck`、`test`、`build` 通過。 [after: 15.1]

## 17. 搜尋列與日期標題一致

- [x] 17.1 依「搜尋列兩種檢視相同」：圖鑑的搜尋列與清單相同（撐滿整列），兩種檢視日期標題的高度與位置一致。完成條件：測試驗證日期標題在清單與圖鑑使用相同的高度類別；在 1280 px 瀏覽器量測兩種檢視的搜尋列寬度與「昨天」標題的頂端位置相同；`lint`、`format:check`（排除 `.agents/skills/design-spec/`）、`typecheck`、`test`、`build` 通過。 [after: 16.1]


## 18. 清單卡片、手機分區、下拉選單與焦點色

- [x] 18.1 依「清單卡片、手機分區、下拉選單與焦點色」：清單卡片類型與日期在左下角、手機清單顯示日期標題。完成條件：測試驗證類型與日期在同一區塊且不含熱量行、日期標題沒有隱藏類別；在 390 px 與 1280 px 瀏覽器確認；`lint`、`format:check`（排除 `.agents/skills/design-spec/`）、`typecheck`、`test`、`build` 通過。 [after: 17.1]
- [x] 18.2 依「清單卡片、手機分區、下拉選單與焦點色」：`SelectField` 改為排序選單樣式的自訂下拉；焦點框改為 `green-deep`，並更新 `design-system.md`。完成條件：測試驗證點開顯示其餘選項、選取後 `onChange` 收到值並收合、標籤與錯誤訊息仍與欄位關聯；元件展示頁在瀏覽器確認；各項檢查通過。 [after: 18.1]

## 19. 下拉選單圖示與卡片點擊效果

- [x] 19.1 依「下拉選單圖示與卡片點擊效果」：下拉箭頭靠右且文字不動；紀錄卡按下縮小、放開彈回。完成條件：元件展示頁與歷史列表在瀏覽器確認樣式；`lint`、`format:check`（排除 `.agents/skills/design-spec/`）、`typecheck`、`test`、`build` 通過。 [after: 18.2]

## 20. 共用按下彈跳效果

- [x] 20.1 依「共用按下彈跳效果」：新增 `press-bounce`、力道調輕並套用到共用元件與歷史頁按鈕。完成條件：元件展示頁與歷史頁在瀏覽器確認套用（縮放 97%、250 ms）；`lint`、`format:check`（排除 `.agents/skills/design-spec/`）、`typecheck`、`test`、`build` 通過。 [after: 19.1]

## 21. 搜尋列分組與選取圓圈

- [x] 21.1 依「搜尋列分組與選取圓圈」：搜尋列兩組按鈕 hover 淺藍、選取模式以空心圓與打勾圓取代「詳細」。完成條件：測試驗證選取模式不顯示「詳細」、圓圈未選與選中的狀態、放大鏡按下後搜尋欄取得焦點；在瀏覽器確認 hover 與圓圈；`lint`、`format:check`（排除 `.agents/skills/design-spec/`）、`typecheck`、`test`、`build` 通過。 [after: 20.1]

## 22. 選取模式的「清除」

- [x] 22.1 依「選取模式的「清除」與圓圈間距」：選取模式「建立」改「清除」並清空選取、圓圈上方 8 px。完成條件：測試驗證選取模式顯示「清除」不顯示「建立」、按下後選取清空且仍在選取模式、沒選時停用、離開後恢復「建立」；在瀏覽器確認；`lint`、`format:check`（排除 `.agents/skills/design-spec/`）、`typecheck`、`test`、`build` 通過。 [after: 21.1]

## 23. 圖鑑「詳細」間距

- [x] 23.1 依「選取模式的「清除」與圓圈間距」：圖鑑卡「詳細」上方留 8 px。完成條件：測試驗證「詳細」有 `pt-2`；在瀏覽器確認；各項檢查通過。 [after: 22.1]

## 24. 圖鑑卡心情位置

- [x] 24.1 依「圖鑑卡心情位置」：沒有心情的圖鑑卡保留心情空位。完成條件：測試驗證沒有心情的卡片有 `size-6` 空位且不給讀屏；瀏覽器量測所有卡片的公里數與卡片底部距離相同；各項檢查通過。 [after: 23.1]

## 25. 沒有更多資料的到底提示

- [x] 25.1 滿足「Reaching the end of all records is acknowledged」，依「沒有更多資料時的到底提示」：全部載入後底部顯示「已經到底啦！快去運動吧！」，滑到底時箭頭與回彈與載入相同、沒有轉圈；載入失敗時不顯示。完成條件：測試驗證有下一批時顯示原本的文字、全載入後顯示新文字、滑到底後列表有回彈樣式且沒有轉圈、載入失敗不顯示；在瀏覽器確認；`lint`、`format:check`（排除 `.agents/skills/design-spec/`）、`typecheck`、`test`、`build` 通過。 [after: 24.1]

## 26. 到底提示只在回彈時出現

- [x] 26.1 依「到底提示只在回彈時出現」：全部載入後提示不佔版面、平常看不到，回彈時淡入、結束後淡出；不顯示箭頭。完成條件：測試驗證全載入後沒有箭頭、提示平常為透明、滑完回彈時為不透明、仍有下一批時行為不變；在瀏覽器確認停止狀態停在最後一筆且回彈時露出提示；各項檢查通過。 [after: 25.1]

## 27. 到底提示改為拉動距離觸發

- [x] 27.1 依「到底提示改為拉動距離觸發」：在底部往下拉超過 30 px 才回彈並顯示提示，一次拉動只彈一次。完成條件：測試驗證拉 10 px 不回彈、拉 40 px 回彈且沒有箭頭、連續拉不重複回彈、回彈結束提示淡出；在瀏覽器以滾輪事件確認連續拉動只彈一次、停手後再拉會再彈；各項檢查通過。 [after: 26.1]

## 28. 手機頁首的山與雲

- [x] 28.1 滿足「The mobile header shows mountains and clouds」，依「手機頁首的山與雲」：頁首漸層放山圖與隨機飄移的白色雲。完成條件：測試驗證山圖存在且為裝飾圖、一段時間後出現雲；在 390 px 寬瀏覽器確認只露山頭、雲為白色半透明；各項檢查通過。 [after: 27.1]

## 29. 顯示已隱藏開關與回最頂

- [x] 29.1 滿足「The top of the list offers a hidden-records switch and a way back to the top」，依「資料區最上方的「顯示已隱藏」開關與「回最頂」」：紀錄區最上方加開關、往下捲出現「回最頂」。完成條件：測試驗證開關預設關閉、在紀錄區內、開啟後以 `includeHidden: true` 查詢、網址 `hidden=1` 時為開啟、沒有紀錄時仍在；開關捲出畫面就出現白底按鈕（以 IntersectionObserver 觀察）（圖示 `rotate-180`），按下 `scrollTop` 回 0 且按鈕消失；在瀏覽器確認；各項檢查通過。 [after: 28.1]

## 30. 排序範例與版面驗證

- [x] 30.1 補上「Desktop layout follows its own design」的版面驗證與排序範例：以規格範例數值（速度 2.5、無、5、1.4）測排序，並在瀏覽器記錄版面量測。完成條件：`api.sample.test.ts` 驗證速度快為 5、2.5、1.4、無，速度慢為 1.4、2.5、5、無，且不改動傳入陣列；瀏覽器量測 360 px 清單與圖鑑沒有水平捲軸、捲動時頁首位置不變，1280 px 搜尋列左右（184–1096 px）與卡片相同、漸層與返回鍵不顯示、「顯示已隱藏」開關在最上方；各項檢查通過。 [after: 29.1]

