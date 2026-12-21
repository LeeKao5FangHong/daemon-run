import { useSyncExternalStore } from 'react';

// 「運動時使用 GPS」的開關，只存在這台裝置；預設開啟。瀏覽器的定位權限另外看
const KEY = 'daemon-run:gps';
const listeners = new Set<() => void>();

export function isGpsOff() {
  try {
    return localStorage.getItem(KEY) === 'off';
  } catch {
    return false;
  }
}

export function setGps(isOn: boolean) {
  try {
    localStorage.setItem(KEY, isOn ? 'on' : 'off');
  } catch {
    // 無法寫入（例如隱私模式）時維持開啟
  }
  listeners.forEach((listener) => listener());
}

// 關閉時開始運動要不要再詢問；預設詢問，「一律不」直接只計時
const NEVER_ASK_KEY = 'daemon-run:gps-never-ask';

export function isGpsNeverAsked() {
  try {
    return localStorage.getItem(NEVER_ASK_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setGpsNeverAsked(isNever: boolean) {
  try {
    localStorage.setItem(NEVER_ASK_KEY, String(isNever));
  } catch {
    // 無法寫入時維持詢問
  }
  listeners.forEach((listener) => listener());
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => void listeners.delete(onChange);
}

export const useGpsOff = () => useSyncExternalStore(subscribe, isGpsOff);
export const useGpsNeverAsked = () => useSyncExternalStore(subscribe, isGpsNeverAsked);
