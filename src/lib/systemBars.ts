import { registerPlugin } from '@capacitor/core';

import { hasNativePlugin, isAndroidApp } from './platform';

// 原生端：android/app/src/main/java/app/daemonrun/SystemBarColorsPlugin.java
type SystemBarColorsPlugin = {
  set(options: { top: string; bottom: string; isDark: boolean }): Promise<void>;
};

const SystemBarColors = registerPlugin<SystemBarColorsPlugin>('SystemBarColors');

// Android App 的狀態列與手勢列底色（WebView 不延伸到系統列下方，畫面與網頁版相同）。
// 狀態列和網頁的 theme-color 一樣用天空最上緣的顏色；isDark 時圖示改成淺色
export function setSystemBarColors(top: string, bottom: string, isDark: boolean) {
  if (!isAndroidApp() || !hasNativePlugin('SystemBarColors')) return;
  void SystemBarColors.set({ top, bottom, isDark }).catch(() => undefined);
}
