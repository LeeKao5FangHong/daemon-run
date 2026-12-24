import { Capacitor } from '@capacitor/core';

// 在 iOS、Android App（Capacitor）裡執行時為 true；網頁（含加到主畫面）為 false（#241）
export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}
