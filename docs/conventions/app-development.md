# App 開發（iOS、Android）

> 技術驗證中（#241），範圍與規格見 #238。

App 用 Capacitor 把網頁版包成 iOS、Android App，畫面和網頁版是同一份程式碼。開發者不一定有 Mac，所以下面分成「有 Mac」與「沒有 Mac」兩種做法；兩種做出來的 App 相同。

## 先在瀏覽器開發

畫面與大部分邏輯照常用 `npm run dev` 在瀏覽器開發與測試，不必每次都開 App。只有下面這些要在 App 裡確認：

- 背景定位（鎖螢幕、切到其他 App 時繼續紀錄）：`features/record/geo/nativeLocationSource.ts`
- 驗證信連結開啟 App：`app/appUrlOpen.ts`
- 登入與 API（App 走 CapacitorHttp，請求改由原生 HTTP 送出）

程式裡判斷是否在 App 一律用 `lib/platform.ts` 的 `isNativeApp()`。

## 需要的環境

| 工作                  | 有 Mac                                     | 沒有 Mac（Windows、Linux）                                                        |
| --------------------- | ------------------------------------------ | --------------------------------------------------------------------------------- |
| Android 建置與除錯    | Android Studio                             | Android Studio                                                                    |
| iOS 建置              | 本機 Xcode                                 | Codemagic 雲端建置（[codemagic.yaml](../../codemagic.yaml)）                      |
| iOS 模擬器            | Xcode 內建                                 | 沒有，只能用實機                                                                  |
| 安裝到 iPhone         | Xcode 直接安裝                             | 有開發者帳號：Codemagic 上傳 TestFlight；沒有：Codemagic 建置後用 Sideloadly 安裝 |
| iPhone 上除錯 WebView | Mac 的 Safari 網頁檢閱器                   | ios-safari-remote-debug-kit（免費）或 inspect.dev（付費）                         |
| 沒有 Apple 開發者帳號 | Xcode 用自己的 Apple ID 簽章，7 天後要重裝 | Codemagic 的 `ios-unsigned` 加 Sideloadly 簽章，7 天後要重裝                      |
| 驗證信連結開啟 App    | 需要 Apple 開發者帳號                      | 需要 Apple 開發者帳號                                                             |

兩種都需要：

- Node 24 以上（Capacitor 9 的要求）
- 實機：背景定位只能在實機上、到戶外測

## 建置指令

| 指令                  | 做什麼                                                                                          |
| --------------------- | ----------------------------------------------------------------------------------------------- |
| `npm run build:app`   | 用 app 模式建置網頁；API 指向 `https://beta.daemon-run.app`，要連其他後端時設 `VITE_API_ORIGIN` |
| `npm run cap:android` | `build:app` 後同步到 `android/`                                                                 |
| `npm run cap:ios`     | `build:app` 後同步到 `ios/`。**只能在 Mac 上執行**：iOS 的套件要建立符號連結，Windows 會失敗    |

改了 `capacitor.config.ts`、加了 plugin、或改了網頁程式後，都要重新執行 `cap:android`／`cap:ios`，App 才會用到新的內容。

開發與 Demo 用的 GPX 重播在 App 裡也能用：建置前設 `VITE_ENABLE_GPS_REPLAY=true`，再開 `/workout/gps?replay=sample-run&speed=10`。

## Android（任何電腦）

1. 安裝 Android Studio（內含 JDK 與 Android SDK）。
2. 執行 `npm run cap:android`，再執行 `npx cap open android` 開啟 Android Studio。
3. 手機開啟「開發人員選項」與「USB 偵錯」後接上電腦，在 Android Studio 按 Run 安裝；也可以選模擬器。
4. 除錯：電腦的 Chrome 開 `chrome://inspect`，找到 App 的 WebView 後按 inspect。
5. 模擬器可以在 Extended controls 的 Location 載入 GPX，模擬移動。

還沒裝 Android Studio 時，可以先在 Codemagic 執行 `android-dev` 下載 APK 安裝。這個 APK 每次的簽章不同，App Links（驗證信連結）要用本機建置的版本測。

## iOS：有 Mac

1. 安裝 Xcode（Capacitor 9 需要 Xcode 27 以上）。
2. 執行 `npm run cap:ios`，再執行 `npx cap open ios` 開啟 Xcode。
3. 在 Xcode 選 App target 的 Signing & Capabilities，設定 Team：
   - **有 Apple 開發者帳號**：選團隊，Bundle ID 維持 `app.daemonrun`。
   - **沒有**：用自己的 Apple ID（Personal Team）。Bundle ID 改成 `app.daemonrun.sideload`，避免正式的 ID 被個人帳號登記走；並刪掉 Associated Domains，個人帳號不支援。
   - 這些簽章設定只留在自己電腦，**不要 commit** `project.pbxproj` 與 `App.entitlements` 的變動。
4. 選模擬器或接上的 iPhone，按 Run。iPhone 第一次安裝要到「設定 > 隱私權與安全性」開啟「開發者模式」，並在「設定 > 一般 > VPN 與裝置管理」信任開發者。
5. 除錯：iPhone 開啟「設定 > Safari > 進階 > 網頁檢閱器」，Mac 的 Safari 從「開發」選單選裝置與 App。Debug 建置預設就能檢閱。
6. 模擬器可用 Features > Location 或 GPX 模擬移動；背景定位仍要實機到戶外測。

要給其他人（包含沒有 Mac 的組員）安裝時，不用自己打包，執行 Codemagic 的 `ios-testflight` 上傳到 TestFlight。

## iOS：沒有 Mac

iOS 只能在 macOS 上建置，所以交給 Codemagic（[codemagic.yaml](../../codemagic.yaml)）。流程要手動執行（Codemagic 網頁或下面的 [`npm run codemagic`](#用指令操作-codemagic)），不會跟著 push 自動跑，以免用掉免費額度。每改一次都要等雲端建置，原生設定以外的修改盡量先在瀏覽器確認。

第一次使用前，在 Codemagic 連結這個 GitHub repo。要建置的分支必須已推送到 GitHub。

### 有 Apple 開發者帳號：`ios-testflight`

建好後自動上傳到 TestFlight，用 iPhone 的 TestFlight App 安裝，不必登記裝置。只給內部測試人員（App Store Connect 團隊成員），不用等 TestFlight 外部測試的審核。

第一次使用前（都在網頁上完成，不需要 Mac）：

1. Apple Developer 的 Identifiers 建立 `app.daemonrun`，勾選 Associated Domains。
2. App Store Connect 建立 App，Bundle ID 選 `app.daemonrun`。
3. Codemagic 的 Team settings > Integrations > Developer Portal 加入 App Store Connect API key，名稱填 `daemon-run`（要和 `codemagic.yaml` 一致）。
4. App Store Connect 的 TestFlight 建立內部測試群組，加入要測試的成員。

之後每次：

1. 執行 `ios-testflight`。build 號碼用 Codemagic 的建置次數自動遞增。
2. 上傳後等 App Store Connect 處理完，在 TestFlight 把這個 build 加到內部測試群組（群組開啟自動發佈就不用手動加）。第一次會問加密相關問題，App 只用 HTTPS 時依畫面說明回答。
3. 在 iPhone 的 TestFlight App 安裝或更新。

TestFlight 版是 Release 建置，WebView 不能用網頁檢閱工具除錯；要除錯時用 `ios-unsigned`（Debug 建置）或請有 Mac 的人用 Xcode 跑。

### 沒有 Apple 開發者帳號：`ios-unsigned`

1. 執行 `ios-unsigned`，下載 `daemon-run-unsigned.ipa`（沒有簽章，Bundle ID 為 `app.daemonrun.sideload`）。用 `npm run codemagic -- run ios-unsigned` 會自動下載。
2. Windows 安裝 iTunes（或 Apple 裝置 App）與 Sideloadly，iPhone 用 USB 接上電腦。
3. 在 Sideloadly 選 ipa，用 Apple ID 登入後安裝。**用另外申請的測試用 Apple ID**，不要用平常的帳號，Sideloadly 是第三方工具。
4. iPhone 開啟「開發者模式」，並在「VPN 與裝置管理」信任這個 Apple ID。
5. 7 天後 App 會打不開，用 Sideloadly 重新安裝。

這種安裝方式測不了驗證信連結（免費簽章不支援 Associated Domains）。

### 除錯

iPhone 開啟網頁檢閱器後用 USB 接上電腦，再用下面其中一個工具連到 App 的 WebView：

- [ios-safari-remote-debug-kit](https://github.com/HimbeersaftLP/ios-safari-remote-debug-kit)：免費，Windows 要先安裝 iTunes 並信任這台 iPhone
- inspect.dev：付費

## 用指令操作 Codemagic

`npm run codemagic`（[scripts/codemagic.mjs](../../scripts/codemagic.mjs)）用 Codemagic API 觸發流程、等建置結束、下載產物，不必開網頁。AI 工具也用這個指令操作 Codemagic。

第一次使用前：

1. 在 Codemagic 的使用者設定（Account settings）找到 API token，按 Show 顯示並複製。
2. 在 repo 根目錄建立 `.env.codemagic.local`，寫一行 `CODEMAGIC_API_TOKEN=<token>`。建議放在主要 checkout 的根目錄，worktree 刪掉後還在；script 會依序找環境變數、目前 checkout、主要 checkout。
3. 執行 `npm run codemagic -- check`，列出 Codemagic 上的 App 就表示可以用。

這個 token 能操作整個 Codemagic 帳號：不要貼到對話或 commit；外流時到同一個頁面按 Revoke 重新產生。Codemagic 上有不只一個 App 時，再加一行 `CODEMAGIC_APP_ID=<App 的 id>`（`check` 會列出 id）。

| 指令                                                | 做什麼                                                                          |
| --------------------------------------------------- | ------------------------------------------------------------------------------- |
| `npm run codemagic -- run ios-unsigned`             | 觸發目前分支的流程，等它結束；成功就下載產物到 `build/codemagic/<流程>-<編號>/` |
| `npm run codemagic -- run android-dev --branch dev` | 指定分支                                                                        |
| `npm run codemagic -- start <流程>`                 | 只觸發，印出 build id 和建置頁面的網址                                          |
| `npm run codemagic -- wait <build id>`              | 等建置結束；失敗時印出失敗步驟的最後 40 行                                      |
| `npm run codemagic -- status <build id>`            | 狀態與產物                                                                      |
| `npm run codemagic -- download <build id>`          | 下載已結束的建置的產物                                                          |
| `npm run codemagic -- log <build id>`               | 失敗步驟的記錄                                                                  |
| `npm run codemagic -- cancel <build id>`            | 取消建置                                                                        |

- Codemagic 建置的是 GitHub 上的版本：分支要先推送，本機還沒推送的 commit 不會包含在內（指令會提醒）。
- 用指令觸發的建置不開遠端連線（SSH／VNC），結束時不會停在 Cleaning up 10 分鐘。在網頁上勾了遠端連線、卡在 Cleaning up 時可以取消，產物在這之前就已經上傳。

## 驗證信連結

Universal Links（iOS）與 App Links（Android）要在 `https://beta.daemon-run.app/.well-known/` 放兩個檔案，網域驗證通過後，點信件連結才會開啟 App：

| 檔案                         | 需要的資料                                            |
| ---------------------------- | ----------------------------------------------------- |
| `apple-app-site-association` | Apple 開發者帳號的 Team ID                            |
| `assetlinks.json`            | Android 簽章的 SHA-256 指紋（本機除錯簽章或正式簽章） |

beta 網域由 `dev` 分支部署，這兩個檔案要另外開 PR 合併到 `dev`。

目前 App 送出的註冊請求沒有 Origin 標頭，驗證信連結會改用 Supabase 的 `site_url`（共用 dev 專案是 `http://localhost:5173`），在手機上打不開。技術驗證時先在 beta **網頁版**註冊，再到裝了 App 的手機上點信件連結。正式做法在 #238 決定。

## 技術驗證的實機測試（#241）

- [ ] 戶外紀錄 30 分鐘，期間鎖螢幕；結束後結果頁沒有訊號中斷的區段，並記下耗電百分比
- [ ] 紀錄中把 App 滑掉後重新開啟，記錄恢復到什麼程度
- [ ] 登入後關掉 App 重開，仍是登入狀態；GPX 匯入成功
- [ ] 點驗證信連結開啟 App 並完成登入（需要開發者帳號與上面兩個檔案）

結果留言在 #241。

## 注意

- `ios/`、`android/` 由 `npx cap add`、`npx cap sync` 產生，不跑 Lint 與 Prettier。`ios/App/App/public`、`android/app/src/main/assets/public` 是建置產物，不進版控。
- Android Studio、Xcode 產生的本機設定（簽章、SDK 路徑等）不要 commit。
- Android 13 以上要有通知權限才看得到紀錄中的常駐通知；背景定位 plugin 不會主動詢問，沒有權限時背景定位仍會運作。
