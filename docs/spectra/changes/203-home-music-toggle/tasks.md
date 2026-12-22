## 1. 首頁音樂接續

- [x] 1.1 （Login music、Music fades out and follows app visibility）登入後的登入音樂改由 `AppLayout` 宣告，計時頁、商店、我的角色與衣櫃除外（設計決定：登入後的音樂由 AppLayout 宣告）；驗證：`SoundHost.test.tsx` 的 AC-SND-21、AC-SND-22 測試，AC-SND-06 加上電腦版的商店視窗，AC-SND-03、AC-SND-15、AC-SND-16 維持通過
- [x] 1.2 （Login music）計時開始後播放運動音樂的部分沿用既有行為；驗證：`LiveRecordPage.sound.test.tsx` 的 AC-SND-05 測試（倒數中沒有音樂，倒數結束後播放）

## 2. 音符按鈕

- [x] 2.1 （Music button on the home page、Sound switches in personal preferences）`MusicToggleButton` 與兩個圖示，放在首頁通知鈴鐺左邊，和設定的「背景音樂」同步，其他頁面沒有（設計決定：音符按鈕使用既有的音樂偏好）；驗證：`SoundHost.test.tsx` 的 AC-SND-19、AC-SND-20 測試
- [x] 2.2 （Button sound）按下音符按鈕沒有按鈕音效；驗證：AC-SND-19 測試
- [x] 2.3 個人偏好設定的「背景音樂」說明文字配合新的範圍

## 3. 收尾檢查 [after: 1.1, 1.2, 2.1, 2.2, 2.3]

- [x] 3.1 `npm run lint`、`npm run format:check`、`npm run typecheck`、`npm run build` 與全部測試通過
- [x] 3.2 NFR-COM-05：360px 寬度的首頁頁首不破版；NFR-COM-06：音符按鈕可用鍵盤操作，有名稱與開關狀態；NFR-COM-11：新增文字都在 `src/locales/zh-TW.ts`
