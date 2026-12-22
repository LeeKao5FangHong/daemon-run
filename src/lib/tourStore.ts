// 逐步導覽：目前播到哪一段的第幾步，以及哪些看過了。
// 「看過了」和入口引導一樣，暫定依帳號存在這台裝置
import { useSyncExternalStore } from 'react';

// home：首頁；history：運動紀錄；goal：目標設定。
// 首頁、運動紀錄在各帳號第一次到該頁時播放；目標設定在第一次運動結束後回首頁時播放
export type TourKind = 'home' | 'history' | 'goal';

export type Tour = {
  kind: TourKind;
  index: number;
  // 導覽刪掉的那一筆（選取鈕的名稱），之後指著它還原
  picked?: string;
} | null;

const PREFIX = 'daemon-run:tour:v1:';
// 做完過一次運動
const WORKOUT_PREFIX = 'daemon-run:workout-done:v1:';
const workoutInMemory = new Set<string>();
let tour: Tour = null;
let isAutoStartOn = true;
const listeners = new Set<() => void>();
// 無法讀寫 localStorage（例如隱私模式）時，至少這次開啟期間不重複播放
const seenInMemory = new Set<string>();

export function setTour(next: Tour) {
  tour = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function getTour() {
  return tour;
}

export function useTour() {
  return useSyncExternalStore(subscribe, () => tour);
}

function readSeen(userId: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(PREFIX + userId) ?? '[]');
    return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function hasSeenTour(userId: string, kind: TourKind) {
  return seenInMemory.has(`${userId}:${kind}`) || readSeen(userId).includes(kind);
}

export function markTourSeen(userId: string, kind: TourKind) {
  if (hasSeenTour(userId, kind)) return;
  seenInMemory.add(`${userId}:${kind}`);
  try {
    localStorage.setItem(PREFIX + userId, JSON.stringify([...readSeen(userId), kind]));
  } catch {
    // 寫不進去就只記在記憶體
  }
}

export function clearSeenTours() {
  seenInMemory.clear();
  workoutInMemory.clear();
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(PREFIX) || key.startsWith(WORKOUT_PREFIX))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    // 讀不到就只清記憶體
  }
}

export function hasDoneWorkout(userId: string) {
  if (workoutInMemory.has(userId)) return true;
  try {
    return localStorage.getItem(WORKOUT_PREFIX + userId) !== null;
  } catch {
    return false;
  }
}

export function markWorkoutDone(userId: string) {
  workoutInMemory.add(userId);
  try {
    localStorage.setItem(WORKOUT_PREFIX + userId, '1');
  } catch {
    // 寫不進去就只記在記憶體
  }
}

// 首頁是否已處理完「獎勵視窗」：目標設定導覽要等它，先讓使用者看到獎勵再接導覽
let isHomeSettled = false;

export function setHomeSettled(next: boolean) {
  if (isHomeSettled === next) return;
  isHomeSettled = next;
  listeners.forEach((listener) => listener());
}

export function useHomeSettled() {
  return useSyncExternalStore(subscribe, () => isHomeSettled);
}

export function isTourAutoStartOn() {
  return isAutoStartOn;
}

/** 測試用：其他畫面的測試不要一進頁面就跳導覽 */
export function setTourAutoStart(isOn: boolean) {
  isAutoStartOn = isOn;
}
