# App 開發（iOS、Android）

> 技術驗證中（#241），範圍與規格見 #238。

App 用 Capacitor 把網頁版包成 iOS、Android App，畫面和網頁版是同一份程式碼。開發者不一定有 Mac，所以下面分成「有 Mac」與「沒有 Mac」兩種做法；兩種做出來的 App 相同。

## 先在瀏覽器開發

畫面與大部分邏輯照常用 `npm run dev` 在瀏覽器開發與測試，不必每次都開 App。只有下面這些要在 App 裡確認：

- 背景定位（鎖螢幕、切到其他 App 時繼續紀錄）：`features/record/geo/nativeLocationSource.ts`
- 驗證信連結開啟 App：`app/appUrlOpen.ts`
- 登入與 API（App 走 CapacitorHttp，請求改由原生 HTTP 送出）
- 下面「App 與網頁版不同的行為」列的項目

程式裡判斷是否在 App 一律用 `lib/platform.ts` 的 `isNativeApp()`；只有 Android 才有的行為用 `isAndroidApp()`。

## App 與網頁版不同的行為

畫面和網頁版相同，但下面這些行為在 App 裡不同（#238 的平台差異，規格定案前先在 #241 分支實作）。iOS 目前只有背景定位與暫存，其他項目的原生部分還沒做，iOS 上照網頁版的行為。

| 項目                  | 網頁版                                          | App                                                                                                | 程式                                                                   |
| --------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| 紀錄中螢幕常亮        | 保持常亮（FR-REC-09）                           | 不保持常亮，鎖定螢幕也會繼續紀錄；倒數提示改成「可以鎖定螢幕」                                     | `LiveRecordPage.tsx`                                                   |
| 手機暫存              | IndexedDB，並要求 `navigator.storage.persist()` | 存在 App 自己的資料夾（`recordings/<id>/`），不用 IndexedDB                                        | `features/record/store/filesystemRecordingStore.ts`                    |
| 定位權限              | 瀏覽器的 Permissions API                        | 問原生的權限；被拒時說明改成 App 設定，並有「前往設定」，回到 App 已開啟就直接定位                 | `features/record/native/recordingSetup.ts`、`GpsGatePage.tsx`          |
| 常駐通知（Android）   | 沒有                                            | 紀錄中顯示運動方式、時間（系統計時器）、距離，可在通知上暫停、繼續；定位成功後問一次通知權限       | `hooks/useWorkoutNotification.ts`、`WorkoutNotificationPlugin.java`    |
| 電池最佳化（Android） | 沒有                                            | 定位成功後若電池用量是「最佳化」，提示一次到 App 設定改成「不受限制」                              | `GpsGatePage.tsx`、`RecordingSetupPlugin.java`                         |
| 返回鍵（Android）     | 瀏覽器的上一頁                                  | 先關最上層的視窗；紀錄中退到背景繼續紀錄；倒數中取消倒數；首頁退到背景；其他回上一頁               | `app/androidBackButton.ts`、`lib/backHandlers.ts`                      |
| 其他 App 的音樂       | 照常播放運動音樂                                | 按下開始時其他 App 正在播放，這次紀錄不播運動音樂（FR-SND-03）                                     | `lib/otherAudio.ts`、`AudioSessionPlugin.java`                         |
| 觸覺回饋              | 沒有                                            | 倒數、暫停、繼續輕震；結算成功震一下                                                               | `lib/haptics.ts`                                                       |
| 加到主畫面提示        | 手機瀏覽器顯示                                  | 不顯示                                                                                             | `AddToHomeBanner.tsx`、`AddToHomePrompt.tsx`                           |
| 狀態列（Android）     | 瀏覽器的 theme-color                            | 狀態列用天空最上緣的顏色，跟著白天、夜間背景切換；定位頁、計時頁跟著時段的天空（白天、黃昏、夜晚） | `lib/systemBars.ts`、`PeriodScenery.tsx`、`SystemBarColorsPlugin.java` |
| 驗證信連結            | 瀏覽器自己帶 Origin                             | API 請求帶 `X-Client-Origin: <API 的網站>`，驗證信連結才會指向 App Links 的網域                    | `lib/apiClient.ts`、`supabase/functions/api/session.ts`                |
| 購買鹹酥雞            | 綠界付款頁（#216）                              | App 商店的 App 內購買，目前是測試商店（見下方「App 內購買鹹酥雞」）                                | `features/character/appStore.ts`、`AppStoreGemTab.tsx`                 |

Android 自己寫的原生 plugin 在 `android/app/src/main/java/app/daemonrun/`，在 `MainActivity` 登記；JS 端用 `registerPlugin` 呼叫，呼叫前用 `hasNativePlugin()` 確認（iOS 還沒有對應的實作）。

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

還沒裝 Android Studio 時，可以先在 Codemagic 執行 `android-dev` 下載 APK 安裝。

開發版（`assembleDebug`）用 repo 裡共用的簽章 `android/app/debug.keystore`（密碼是 Android 預設的公開值 `android`），每台電腦和 Codemagic 建出來的 APK 簽章相同，可以互相覆蓋安裝，`public/.well-known/assetlinks.json` 的指紋也是這一把。手機上裝過舊簽章的版本時，要先解除安裝。正式版的簽章另外設定，不能用這把。

### 命令列（不開 Android Studio）

沒有設定環境變數時，指令裡自己帶 `JAVA_HOME`（Android Studio 內附的 JDK）與 `ANDROID_HOME`：

```powershell
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'; $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"; npm run cap:android; .\android\gradlew.bat -p android assembleDebug
```

APK 在 `android/app/build/outputs/apk/debug/app-debug.apk`，用 `adb install -r` 安裝。

不開視窗啟動模擬器時加 `-gpu host`（`emulator -avd <名稱> -no-window -gpu host`）。沒加會改用軟體繪圖，CPU 幾乎吃滿，本機的函式與測試都會逾時。

### 連本機後端

要在模擬器裡登入、紀錄，又不想動共用的 dev 專案時，App 可以連本機的 Supabase（Docker），經過 Vite 開發伺服器轉發（Cookie 的路徑是 `/api`，直接連 Supabase 的函式網址帶不到 Cookie）：

1. 照 `pr-local-test` skill 的「路線本機」啟動本機 Supabase 與 `npx supabase functions serve api`，建立測試帳號。
2. 啟動 Vite，轉發到本機的函式：`API_PROXY_TARGET=http://127.0.0.1:54321 npx vite --port 5173`。
3. 建置 App 時指定 API：`VITE_API_ORIGIN=http://localhost:5173 npm run cap:android`，再 `assembleDebug`。
4. 安裝後執行 `adb reverse tcp:5173 tcp:5173`，App 裡的 `localhost:5173` 就會連到電腦。

開發版才允許連 `localhost`、`10.0.2.2` 的 http（`android/app/src/debug/res/xml/network_security_config.xml`），正式版只能用 HTTPS。驗證信會寄到本機的 Mailpit（`http://127.0.0.1:54324`）。

- 電腦負載高時，`functions serve` 的每個請求都會重新啟動函式，超過 CPU 上限就被中止（log 出現 `CPU time soft limit reached`），App 會顯示資料載入失敗。先確認模擬器有加 `-gpu host`。
- Cookie 不分埠號：除錯時在 App 裡直接打 `localhost` 其他埠號的 API（例如 54321），未登入的回應會清除 Cookie，連 `localhost:5173` 的登入也一起被清掉。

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

`assetlinks.json` 已經放在 `public/.well-known/`（開發版共用簽章的指紋）。beta 網域由 `dev` 分支部署，要另外開 PR 合併到 `dev` 才會生效；`apple-app-site-association` 等有 Team ID 再加。

App 的 API 請求走原生 HTTP，沒有 Origin，也不能自訂（Capacitor 的 fetch 會先建瀏覽器的 `Request`，`Origin` 是禁止自訂的標頭，會被丟掉），所以改帶 `X-Client-Origin: <API 的網站>`，後端沒有 Origin 時讀它產生驗證信連結。在 App 註冊時，連結會指向 `https://beta.daemon-run.app/register/verified`，網域驗證通過後點連結就會開啟 App。後端這段改動要部署到雲端專案才生效。

## App 內購買鹹酥雞

Google Play 與 App Store 規定 App 裡賣的虛擬貨幣要用它們的 App 內購買，不能導向綠界，所以 App 版的「購買鹹酥雞」分頁另走 App 商店的流程（`AppStoreGemTab`），網頁版不變。規格還沒寫這段，要等 #238 決定（價格是否和網頁相同、商店抽成、退款）。

1. 使用者在 App 商店付款，拿到購買憑證（Google Play 的 `purchaseToken`、App Store 的交易 id）。
2. 憑證先存在手機（`localStorage` 的 `daemon-run:app-store-pending`），再送 `POST /api/v1/shop/app-store-purchases`。
3. 後端驗證憑證、依商品代碼決定個數（`APP_STORE_PRODUCTS`，在 `src/types/api/character.ts`），在同一個交易寫購買紀錄（`app_store_purchases`）、加鹹酥雞、寫一筆流水；同一個憑證只入帳一次。
4. 入帳後通知商店「已交付」，刪掉手機上的憑證。送後端失敗（斷線、App 被關掉）時憑證留著，下次打開商店自動補送。

**目前只有測試商店**（`store: test`）：沿用之前「付款服務尚未開通，鹹酥雞直接入帳」的測試流程，畫面上的確認視窗就是付款，確認後產生 `test_<UUID>` 的憑證。後端只在開了測試工具的環境（`ENABLE_TEST_ENDPOINTS=true`）接受，正式環境回 `store_unavailable`，不會送出免費的鹹酥雞。

要換成真的商店時，在 `appStore.ts` 新增一個 `AppStoreBilling` 實作，`currentAppStore()` 依平台回傳它，並在後端 `services/appStore.ts` 補上驗證：

| 商店        | 需要準備                                                                                                            | 後端驗證                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Google Play | Play Console 開發者帳號、App 上傳到測試軌道、建立 `gems_30` 等消耗性商品、授權測試人員；服務帳號金鑰放後端環境變數  | Google Play Developer API `purchases.products` |
| App Store   | Apple 開發者帳號、App Store Connect 建立同樣代碼的消耗性商品、沙盒測試帳號；App Store Server API 金鑰放後端環境變數 | App Store Server API                           |

兩邊都要一個原生的購買套件（例如 `cordova-plugin-purchase`、RevenueCat），加入前先問過。

本機測試：照上面「連本機後端」，函式要帶 `ENABLE_TEST_ENDPOINTS=true`，資料庫要有 `20261228090000_create_app_store_purchases.sql`。

## 技術驗證的實機測試（#241）

- [ ] 戶外紀錄 30 分鐘，期間鎖螢幕；結束後結果頁沒有訊號中斷的區段，並記下耗電百分比
- [ ] 紀錄中把 App 滑掉後重新開啟，記錄恢復到什麼程度
- [ ] 登入後關掉 App 重開，仍是登入狀態；GPX 匯入成功
- [ ] 點驗證信連結開啟 App 並完成登入（需要開發者帳號與上面兩個檔案）

結果留言在 #241。

## 注意

- `ios/`、`android/` 由 `npx cap add`、`npx cap sync` 產生，不跑 Lint 與 Prettier。`ios/App/App/public`、`android/app/src/main/assets/public` 是建置產物，不進版控。
- Android Studio、Xcode 產生的本機設定（簽章、SDK 路徑等）不要 commit。
- Android 13 以上要有通知權限才看得到紀錄中的常駐通知；定位頁在定位成功後會問一次（`RecordingSetupPlugin`），使用者拒絕時背景定位仍會運作，只是看不到通知。
- 常駐通知是背景定位 plugin 的前景服務發的，`WorkoutNotificationPlugin` 用同一個通知 ID（28351）與通知類別更新內容。升級 `@capacitor-community/background-geolocation` 時要確認這兩個值沒有改。
- 背景定位 plugin 的服務預設對外開放（`exported="true"`），`AndroidManifest.xml` 改成只給自己用。
- `android:allowBackup="false"`：登入 Cookie 與紀錄暫存不跟著雲端備份搬到別的手機。
- App 退到背景約一分鐘後，WebView 會凍結頁面：`setTimeout`、`setInterval` 與 React 排程的 render 都停住，原生呼叫 JS 的回呼（定位點、plugin 的結果）仍會執行，回到前景時再一次處理累積的更新。紀錄中背景要做的事都由定位回呼推動：頁面隱藏時 `useGeoTracker` 用 `flushSync` 同步 render，暫存在收到定位點時檢查是否滿 30 秒，常駐通知跟著距離更新。新增在背景要執行的邏輯時，不要只靠計時器。
- 原生 plugin 讀 JS 傳來的數字不要用 `call.getLong()`：數字在 int 範圍內會解析成 `Integer`，`getLong` 拿到的是預設值。改用 `call.getData().optLong()`。
