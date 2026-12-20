// 每日目標的生效時間：第一次設定立即生效，之後的修改（含取消）隔天 00:00 起生效。
// 個人資料只存最新設定的值；生效前仍要用的舊值暫定依帳號存在這台裝置
import { useState, useSyncExternalStore } from 'react';

import { DAY_MS, toParts } from '@/lib/taipeiTime';

const listeners = new Set<() => void>();
const storageKey = (userId: string) => `daemon-run:daily-goal:v1:${userId}`;

// 有紀錄就代表設定過；from 那天之前仍用 minutes（null 是沒有目標）
type Stored = { hold?: { minutes: number | null; from: string } };

export type DailyGoalState = {
  // 今天生效的分鐘數，null 是沒有目標
  minutes: number | null;
  // 有還沒生效的修改
  isPending: boolean;
  // 還沒設定過：這次設定立即生效
  isFirst: boolean;
};

function toDate(at: number) {
  const { year, month, day } = toParts(at);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function readRaw(userId: string): string | null {
  try {
    return localStorage.getItem(storageKey(userId));
  } catch {
    return null;
  }
}

function resolve(raw: string | null, saved: number | null, now: number): DailyGoalState {
  let stored: Stored | undefined;
  try {
    stored = raw === null ? undefined : (JSON.parse(raw) as Stored);
  } catch {
    // 壞掉的內容當作沒有待生效的修改
  }
  const hold = stored?.hold;
  const isFirst = !stored && saved === null;
  return hold && toDate(now) < hold.from
    ? { minutes: hold.minutes, isPending: true, isFirst }
    : { minutes: saved, isPending: false, isFirst };
}

/** 個人資料存好後呼叫；saved 是存之前個人資料裡的值 */
export function recordDailyGoalChange(
  userId: string,
  saved: number | null,
  value: number | null,
  now = Date.now(),
) {
  const { minutes, isFirst } = resolve(readRaw(userId), saved, now);
  const stored: Stored =
    isFirst || value === minutes ? {} : { hold: { minutes, from: toDate(now + DAY_MS) } };
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(stored));
  } catch {
    // 寫不進去（例如隱私模式）就直接用新值
  }
  listeners.forEach((listener) => listener());
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => void listeners.delete(onChange);
}

export function useDailyGoal(
  userId: string | undefined,
  saved: number | null,
  at?: number,
): DailyGoalState {
  const [openedAt] = useState(Date.now);
  const raw = useSyncExternalStore(subscribe, () => (userId ? readRaw(userId) : null));
  return resolve(raw, saved, at ?? openedAt);
}
