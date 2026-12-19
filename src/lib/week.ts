import { DAY_MS, startOfDay, toParts, weekdayOf } from './taipeiTime';

const toDate = (epochMs: number) => {
  const { year, month, day } = toParts(epochMs);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

/** 這一週的起始日（週日，台灣時間）YYYY-MM-DD；offset 為往後幾週 */
export function weekStartOf(at: number, offset = 0): string {
  return toDate(startOfDay(at) - weekdayOf(at) * DAY_MS + offset * 7 * DAY_MS);
}
