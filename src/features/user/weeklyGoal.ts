import { useSyncExternalStore } from 'react';

// 每週運動次數目標。後端目前沒有提供這個欄位（113 已從 API 移除），
// 暫定依帳號存在這台裝置；後端支援後改走 /me/profile
export const WEEKLY_COUNT_MAX = 7;
const listeners = new Set<() => void>();
const storageKey = (userId: string) => `daemon-run:weekly-goal:v1:${userId}`;

// 0 表示未設置
function read(userId: string): number {
  try {
    const value = Number(localStorage.getItem(storageKey(userId)));
    return Number.isInteger(value) && value > 0 && value <= WEEKLY_COUNT_MAX ? value : 0;
  } catch {
    return 0;
  }
}

/** 無法寫入（例如隱私模式）時丟出錯誤，由畫面提示儲存失敗 */
export function setWeeklyGoal(userId: string, count: number) {
  localStorage.setItem(storageKey(userId), String(count));
  listeners.forEach((listener) => listener());
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => void listeners.delete(onChange);
}

export const useWeeklyGoal = (userId: string | undefined) =>
  useSyncExternalStore(subscribe, () => (userId ? read(userId) : 0));
