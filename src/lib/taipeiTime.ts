// 日期時間以台灣時間（UTC+8，沒有日光節約）計算，與瀏覽器時區無關。
// 作法：把時間戳加 8 小時後，用 UTC 欄位讀出「台灣牆上時間」
const OFFSET_MS = 8 * 60 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

export type TimeParts = { year: number; month: number; day: number; hour: number; minute: number };

export function toParts(at: number): TimeParts {
  const date = new Date(at + OFFSET_MS);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hour: date.getUTCHours(),
    minute: date.getUTCMinutes(),
  };
}

export function fromParts({ year, month, day, hour, minute }: TimeParts): number {
  return Date.UTC(year, month - 1, day, hour, minute) - OFFSET_MS;
}

export function floorToMinute(at: number): number {
  return Math.floor(at / MINUTE_MS) * MINUTE_MS;
}

// 當天台灣時間 00:00 的時間戳
export function startOfDay(at: number): number {
  return Math.floor((at + OFFSET_MS) / DAY_MS) * DAY_MS - OFFSET_MS;
}

// 0 = 週日
export function weekdayOf(at: number): number {
  return new Date(at + OFFSET_MS).getUTCDay();
}
