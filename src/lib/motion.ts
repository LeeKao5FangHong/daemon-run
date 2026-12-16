import { useSyncExternalStore } from 'react';

// 「播放動畫」的開關，只存在這台裝置。關掉時在 <html> 掛 data-motion-off，樣式見 index.css
const KEY = 'daemon-run:motion';
const ATTRIBUTE = 'data-motion-off';
const listeners = new Set<() => void>();

export const isMotionOff = () => document.documentElement.hasAttribute(ATTRIBUTE);

// 程式驅動的動畫用：使用者關掉動畫，或系統要求減少動態效果
export const prefersStillness = () =>
  isMotionOff() || (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);

function apply(isOn: boolean) {
  document.documentElement.toggleAttribute(ATTRIBUTE, !isOn);
  listeners.forEach((listener) => listener());
}

export function setMotion(isOn: boolean) {
  try {
    localStorage.setItem(KEY, isOn ? 'on' : 'off');
  } catch {
    // 無法寫入（例如隱私模式）時只在這次生效
  }
  apply(isOn);
}

// App 啟動時套用上次的選擇
export function applyStoredMotion() {
  try {
    apply(localStorage.getItem(KEY) !== 'off');
  } catch {
    apply(true);
  }
}

export function useMotionOff() {
  return useSyncExternalStore((onChange) => {
    listeners.add(onChange);
    return () => listeners.delete(onChange);
  }, isMotionOff);
}
