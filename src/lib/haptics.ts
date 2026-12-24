import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

import { isNativeApp } from './platform';

// 觸覺回饋（#238「App 專屬互動」）：只在 App 裡震動。網頁不呼叫 navigator.vibrate：
// iOS Safari 不支援，Android 瀏覽器的震動又太強。失敗（裝置沒有震動馬達）時不做事

// 按下計時相關的按鈕、倒數每一秒
export function tapFeedback(strength: 'light' | 'medium' = 'light') {
  if (!isNativeApp()) return;
  const style = strength === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light;
  void Haptics.impact({ style }).catch(() => undefined);
}

// 完成一件事：結算成功、獲得徽章
export function successFeedback() {
  if (!isNativeApp()) return;
  void Haptics.notification({ type: NotificationType.Success }).catch(() => undefined);
}
