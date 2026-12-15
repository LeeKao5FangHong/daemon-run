export type DayPeriod = 'day' | 'dusk' | 'night';

// 計時頁背景用的時段，依瀏覽器當地時間（issue #78），邊界同規格書的「預設標題時段」。
// 預設標題用的是紀錄時區，兩者分開
export function dayPeriod(at: number): DayPeriod {
  const date = new Date(at);
  const minutes = date.getHours() * 60 + date.getMinutes();
  if (minutes >= 7 * 60 && minutes < 15 * 60 + 30) return 'day';
  if (minutes >= 15 * 60 + 30 && minutes < 19 * 60) return 'dusk';
  return 'night';
}
