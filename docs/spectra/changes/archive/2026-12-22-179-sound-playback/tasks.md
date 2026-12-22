<!-- 每個任務先寫測試再實作（.spectra.yaml 的 tdd: true）。測試以假的音訊引擎驗證播放呼叫，不需要音檔。 -->

## 1. 偏好與開關

- [x] 1.1 （Sound switches in personal preferences）`soundPrefs` 與 `useSoundPrefs` 提供兩個獨立偏好：兩者預設都開啟（#196 前為音樂關閉），存在這台裝置，無法寫入時只在這次生效（設計決定：開關沿用裝置偏好的既有做法、聲音程式放在共用層）；驗證：`soundPrefs.test.ts` 的 AC-SND-01、AC-SND-02 測試
- [x] 1.2 （Sound switches in personal preferences）個人偏好設定在「深色模式」下方顯示 `SoundSettings` 的「背景音樂」與「音效」開關，文字放 `src/locales/zh-TW.ts`，其他畫面沒有音樂按鈕；驗證：`SoundSettings.test.tsx` 的 AC-SND-01、AC-SND-02 測試

## 2. 播放引擎 [after: 1.1]

- [x] 2.1 （Sound failures never affect the app）`audioEngine` 提供共用的 `AudioContext`、載入與解鎖；沒有 `AudioContext`、音檔 404、解碼失敗或解鎖被拒時都不拋出例外也不提示（設計決定：音樂與音效共用一個 Web Audio 引擎）；驗證：`bgmPlayer.test.ts`、`sfxPlayer.test.ts` 的 NFR-SND-03 測試與 `SoundHost.test.tsx` 的 AC-SND-14 測試
- [x] 2.2 （Music fades out and follows app visibility）`bgmPlayer` 循環播放、記住位置、1 秒淡出，淡出途中回來時接續，頁面隱藏時暫停、回來時接續，運動暫停中回來仍維持暫停；驗證：`bgmPlayer.test.ts` 的 AC-SND-07 與淡出測試
- [x] 2.3 （Button sound、Error sound）`sfxPlayer` 播放三個音效，音效關閉時不載入也不播放、切換為關閉時停止播放，錯誤音效 300 毫秒內只播一次（設計決定：錯誤音效在短時間內只播一次、音檔只在需要時載入）；驗證：`sfxPlayer.test.ts`

## 3. 背景音樂 [after: 2.2]

- [x] 3.1 （Blocked autoplay is silent）`SoundHost` 在第一次點擊或按鍵時解鎖聲音，被擋下時沒有錯誤訊息，解鎖後開始播放（設計決定：第一次點擊時解鎖聲音）；驗證：`SoundHost.test.tsx` 的 AC-SND-08 測試
- [x] 3.2 （Login music）登入頁與註冊流程播放登入音樂，互相切換時不重新開始，到歡迎頁或忘記密碼時淡出（忘記密碼在 #196 後改為接續，見 6.2）（設計決定：背景音樂由畫面宣告，播放器決定接續或淡出）；驗證：`SoundHost.test.tsx` 以 `routes` 測試 AC-SND-03
- [x] 3.3 （Workout music）開始計時後播放運動音樂，GPS 紀錄與只計時都有，隨暫停與繼續切換，結束、上傳與結果畫面沒有音樂；規格已由 PR #183 同步；驗證：`LiveRecordPage.sound.test.tsx` 的 AC-SND-05（GPS 紀錄與只計時）與淡出測試
- [x] 3.4 （Music is downloaded only when enabled）音樂關閉時開啟登入頁與紀錄中畫面都不下載音樂檔；驗證：`SoundHost.test.tsx`（登入頁）、`LiveRecordPage.sound.test.tsx`（紀錄中）與 `bgmPlayer.test.ts` 的 AC-SND-04 測試確認沒有下載 `.m4a`

## 4. 音效 [after: 2.3, 3.1]

- [x] 4.1 （Button sound）全 App 可用的按鈕播放一次按鈕音效，停用中的按鈕、開關、分頁、有 `aria-pressed` 的選項與文字連結沒有聲音，外觀是按鈕的連結以 `data-sfx="button"` 播放（設計決定：按鈕音效用全域監聽）；驗證：`SoundHost.test.tsx` 的 AC-SND-09 測試
- [x] 4.2 （Error sound）欄位錯誤、錯誤小提示與錯誤狀態出現時播放錯誤音效，同時多個只播一次，畫面文字不變；驗證：`useErrorSfx.test.tsx` 的 AC-SND-10 測試，體重與身高欄位同時出錯（表單實際行為見 design.md「Open Questions」）
- [x] 4.3 （Badge sound）獲得徽章時在開場第 1.2 秒播放徽章音效，徽章在音效開始後 0.8 秒出現，第二個徽章不播，減少動態時照常播放（設計決定：徽章音效接在開場動畫裡）；驗證：`BadgeEarnedOverlay` 的 AC-SND-11、AC-SND-12 測試
- [x] 4.4 （Sound switches in personal preferences）音效關閉時按鈕、錯誤與徽章都沒有聲音，提示與動畫照常顯示；驗證：AC-SND-13 測試

## 6. 試聽後的調整（#196）[after: 3.2, 4.1, 4.3]

- [x] 6.1 （Sound switches in personal preferences）背景音樂預設改為開啟；驗證：`soundPrefs.test.ts`、`SoundSettings.test.tsx` 的 AC-SND-01、AC-SND-02 測試，`SoundHost.test.tsx` 的 AC-SND-04 改為先關閉音樂
- [x] 6.2 （Login music）忘記密碼流程與首頁也播登入音樂，登入後進首頁接續；驗證：`SoundHost.test.tsx` 的 AC-SND-03、AC-SND-15 測試
- [x] 6.3 （Shop music）商店、我的角色、衣櫃播放商店音樂並互相接續，加入 `public/sounds/03-shop.m4a`；驗證：`SoundHost.test.tsx` 的 AC-SND-06、AC-SND-16 測試
- [x] 6.4 （Music pauses during reward animations）獲得徽章或配件的動畫顯示時暫停音樂，關閉後接續；驗證：`BadgeEarnedOverlay.test.tsx` 的 AC-SND-17 與 `bgmPlayer.test.ts` 的 FR-SND-11 測試
- [x] 6.5 （Button sound）音樂音量 0.35、漢堡選單項目有按鈕音效；驗證：`bgmPlayer.test.ts` 的 NFR-SND-05 與 `SoundHost.test.tsx` 的 AC-SND-18 測試

## 5. 收尾檢查 [after: 1.2, 3.2, 3.3, 3.4, 4.1, 4.2, 4.3, 4.4, 6.1, 6.2, 6.3, 6.4, 6.5]

- [x] 5.1 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run build` 與全部測試通過；結果：dev `ae8e2d7` 全部通過，測試 1367 項
- [x] 5.2 NFR-SND-01：PR #180 合併後確認每首音樂不超過 700 KB、三個音效合計不超過 500 KB；NFR-SND-04：PR 說明記錄音檔為團隊以程式合成；結果：音樂最大 648 KB（`01-login.m4a`），音效合計 408 KB，合成方式記在 PR #180
- [x] 5.3 NFR-COM-06、FR-SND-10：逐一確認有聲音的結果都有文字或圖示，兩個開關可用鍵盤操作並有名稱；NFR-COM-05：手機寬度下設定版面正常；NFR-COM-08、11：音檔失敗沒有提示，新增文字都在 `src/locales/zh-TW.ts`；結果：以 360px 寬度的瀏覽器確認版面與鍵盤操作，其餘以程式碼與測試確認
- [ ] 5.4 NFR-COM-04、NFR-SND-02：以 iOS Safari 與 Android Chrome 實機確認自動播放解鎖、淡出、切換 App、循環接點與按鈕延遲，並記錄是否中斷其他 App 的音樂；結果：**未做** iOS Safari 與 Android Chrome 的完整實機測試，2026-12-22 由開發者試聽後決定直接封存，之後發現問題另開 issue
