import { useState, useSyncExternalStore } from 'react';

import { weekStartOf } from '@/lib/week';

// 每週運動次數目標。後端目前沒有提供這個欄位（113 已從 API 移除），
// 暫定依帳號存在這台裝置；後端支援後改走 /me/profile
export const WEEKLY_COUNT_MAX = 7;
const listeners = new Set<() => void>();
const STORAGE_PREFIX = 'daemon-run:weekly-goal:v1:';
const storageKey = (userId: string) => `${STORAGE_PREFIX}${userId}`;

// count 是目前生效的次數（0 是未設置）；next 是已經改好、從 from 那週起生效的次數
type Stored = { count: number; next?: { count: number; from: string } };

export type WeeklyGoal = {
  // 本週生效的次數，0 表示未設置
  count: number;
  // 下週起才生效的次數；沒有待生效的修改是 null
  pending: number | null;
  // 待生效的修改從哪一個週一開始（YYYY-MM-DD）
  pendingFrom?: string;
  // 還沒設置過：第一次設置本週就生效
  isFirst: boolean;
};

const isCount = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= WEEKLY_COUNT_MAX;

function readRaw(userId: string): string | null {
  try {
    return localStorage.getItem(storageKey(userId));
  } catch {
    return null;
  }
}

function resolve(raw: string | null, now: number): WeeklyGoal {
  let stored: Stored | undefined;
  try {
    const value = raw === null ? undefined : (JSON.parse(raw) as unknown);
    // 舊格式只存一個數字
    stored = typeof value === 'number' ? { count: value } : (value as Stored | undefined);
  } catch {
    // 壞掉的內容當作沒設置過
  }
  if (!stored || !isCount(stored.count)) return { count: 0, pending: null, isFirst: true };
  const { count, next } = stored;
  if (!next || !isCount(next.count)) return { count, pending: null, isFirst: false };
  return next.from <= weekStartOf(now)
    ? { count: next.count, pending: null, isFirst: false }
    : { count, pending: next.count, pendingFrom: next.from, isFirst: false };
}

/** 第一次設置本週生效，之後的修改下週日起生效。無法寫入（例如隱私模式）時丟出錯誤 */
export function setWeeklyGoal(userId: string, value: number, now = Date.now()) {
  const { count, isFirst } = resolve(readRaw(userId), now);
  const stored: Stored = isFirst
    ? { count: value }
    : value === count
      ? { count }
      : { count, next: { count: value, from: weekStartOf(now, 1) } };
  localStorage.setItem(storageKey(userId), JSON.stringify(stored));
  listeners.forEach((listener) => listener());
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => void listeners.delete(onChange);
}

export function useWeeklyGoal(userId: string | undefined, at?: number): WeeklyGoal {
  const [openedAt] = useState(Date.now);
  const raw = useSyncExternalStore(subscribe, () => (userId ? readRaw(userId) : null));
  return resolve(raw, at ?? openedAt);
}

/** 測試用：清掉所有帳號的設定週期（待生效的修改，回到沒設置過） */
export function clearWeeklyGoalCycles() {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(STORAGE_PREFIX))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    // 讀不到就算了
  }
  listeners.forEach((listener) => listener());
}
