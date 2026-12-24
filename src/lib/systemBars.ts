import { registerPlugin } from '@capacitor/core';

import { hasNativePlugin, isAndroidApp } from './platform';

// 原生端：android/app/src/main/java/app/daemonrun/SystemBarColorsPlugin.java
type SystemBarColorsPlugin = {
  set(options: {
    top: string;
    bottom: string;
    isTopDark: boolean;
    isBottomDark: boolean;
  }): Promise<void>;
};

const SystemBarColors = registerPlugin<SystemBarColorsPlugin>('SystemBarColors');

type BarColor = { color: string; isDark: boolean };

// 全站的顏色（theme.ts 依白天、夜間背景設定），以及頁面蓋過的狀態列顏色
let top: BarColor = { color: '#ffffff', isDark: false };
let bottom: BarColor = { color: '#ffffff', isDark: false };
let topOverride: BarColor | null = null;

function push() {
  if (!isAndroidApp() || !hasNativePlugin('SystemBarColors')) return;
  const shown = topOverride ?? top;
  void SystemBarColors.set({
    top: shown.color,
    bottom: bottom.color,
    isTopDark: shown.isDark,
    isBottomDark: bottom.isDark,
  }).catch(() => undefined);
}

// Android App 的狀態列與手勢列底色（WebView 不延伸到系統列下方，畫面與網頁版相同）。
// 狀態列和網頁的 theme-color 一樣用天空最上緣的顏色；isDark 時圖示改成淺色
export function setSystemBarColors(topColor: string, bottomColor: string, isDark: boolean) {
  top = { color: topColor, isDark };
  bottom = { color: bottomColor, isDark };
  push();
}

// 頁面最上緣不是全站的天空時（計時頁、定位頁依時段換天空），狀態列改用頁面的顏色；
// 回傳的函式還原成全站的顏色（之後又有別的頁面蓋過時不動）
export function overrideStatusBar(color: string, isDark: boolean): () => void {
  const entry = { color, isDark };
  topOverride = entry;
  push();
  return () => {
    if (topOverride !== entry) return;
    topOverride = null;
    push();
  };
}
