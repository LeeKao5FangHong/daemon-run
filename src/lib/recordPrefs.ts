import { useSyncExternalStore } from 'react';

// 「建立紀錄時自動展開更多選項」的開關，只存在這台裝置；預設開啟。規格沒有這個設定，暫定
const KEY = 'daemon-run:record-more-open';
const listeners = new Set<() => void>();

export function isMoreOptionsAutoOpen() {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setMoreOptionsAutoOpen(isOn: boolean) {
  try {
    localStorage.setItem(KEY, isOn ? 'on' : 'off');
  } catch {
    // 無法寫入（例如隱私模式）時維持開啟
  }
  listeners.forEach((listener) => listener());
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => void listeners.delete(onChange);
}

export const useMoreOptionsAutoOpen = () => useSyncExternalStore(subscribe, isMoreOptionsAutoOpen);
