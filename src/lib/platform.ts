import { Capacitor } from '@capacitor/core';

// 在 iOS、Android App（Capacitor）裡執行時為 true；網頁（含加到主畫面）為 false（#241）
export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

// Android App 才有的行為（返回鍵、常駐通知、電池最佳化）用這個判斷
export function isAndroidApp(): boolean {
  return Capacitor.getPlatform() === 'android';
}

// 這個 App 自己寫的原生 plugin（android/app/src/main/java/app/daemonrun/）。
// 還沒做 iOS 版、或舊版 App 沒有時，呼叫前先確認，沒有就照網頁的做法
export function hasNativePlugin(name: string): boolean {
  return Capacitor.isPluginAvailable(name);
}
