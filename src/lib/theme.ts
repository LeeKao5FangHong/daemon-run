import { useSyncExternalStore } from 'react';

import { setSystemBarColors } from './systemBars';

// 「夜間背景」：沒選過時跟著系統外觀；使用者在個人偏好選過，就以選擇為準，只存在這個瀏覽器。
// 目前結果寫在 <html data-theme="dark|light">，樣式見 index.css
const KEY = 'daemon-run:theme';
const QUERY = '(prefers-color-scheme: dark)';
const listeners = new Set<() => void>();

function stored(): 'dark' | 'light' | null {
  try {
    const value = localStorage.getItem(KEY);
    return value === 'dark' || value === 'light' ? value : null;
  } catch {
    return null;
  }
}

export function isDark() {
  const choice = stored();
  return choice ? choice === 'dark' : (window.matchMedia?.(QUERY).matches ?? false);
}

// 天空最上緣的顏色（同 index.css 的 --color-sky-top、--color-sky-top-night）
const BAR_COLOR = { light: '#75c4e9', dark: '#724c92' };
// Android App 的手勢列底色（同 index.css 的 --color-surface）
const BOTTOM_BAR_COLOR = { light: '#ffffff', dark: '#12355d' };

function apply() {
  const theme = isDark() ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  setSystemBarColors(BAR_COLOR[theme], BOTTOM_BAR_COLOR[theme], theme === 'dark');
  // iOS 只改 content 不一定重新上色，整個標籤換掉
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    const next = meta.cloneNode() as HTMLMetaElement;
    next.content = BAR_COLOR[theme];
    meta.replaceWith(next);
  }
  listeners.forEach((listener) => listener());
}

export function setDark(isOn: boolean) {
  try {
    localStorage.setItem(KEY, isOn ? 'dark' : 'light');
  } catch {
    // 無法寫入（例如隱私模式）時，這次無法生效，維持原狀
    return;
  }
  apply();
}

// App 啟動時套用上次的選擇；沒選過時，系統外觀改變也跟著變
export function applyStoredTheme() {
  apply();
  window.matchMedia?.(QUERY).addEventListener?.('change', apply);
}

export function useDark() {
  return useSyncExternalStore((onChange) => {
    listeners.add(onChange);
    const list = window.matchMedia?.(QUERY);
    list?.addEventListener?.('change', onChange);
    return () => {
      listeners.delete(onChange);
      list?.removeEventListener?.('change', onChange);
    };
  }, isDark);
}
