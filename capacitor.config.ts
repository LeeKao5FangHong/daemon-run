// Capacitor 設定（#241 技術驗證）：把 npm run build 的 dist/ 包成 iOS、Android App
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // iOS 的 Bundle ID 不能有底線、Android 的 applicationId 不能有連字號，所以不用 daemon-run。上架後不能改
  appId: 'app.daemonrun',
  appName: 'daemon-run',
  webDir: 'dist',
  android: {
    // 背景定位 plugin 的建議：不設的話，App 在背景約 5 分鐘後定位會停止
    useLegacyBridge: true,
  },
  plugins: {
    // App 的頁面來源是 capacitor://localhost（iOS）或 https://localhost（Android），呼叫 API 變成跨站；
    // iOS 預設擋第三方 Cookie。請求改走原生 HTTP，登入 Cookie 存在原生的 Cookie 儲存區
    CapacitorHttp: {
      enabled: true,
    },
  },
};

export default config;
