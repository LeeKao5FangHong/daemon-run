// 紀錄的顯示格式（NFR-HIST-02：列表與詳情共用）。只回傳數值字串，單位文字由元件從 locales 取得。
// 沒有資料回傳 null，畫面顯示「—」。熱量以 API 回傳為準，這裡只四捨五入（NFR-KCAL-01）。

export function formatDistanceKm(distanceM: number | null): string | null {
  return distanceM === null ? null : (distanceM / 1000).toFixed(2);
}

export function formatKcal(kcal: number): string {
  return String(Math.round(kcal));
}

export function formatPace(avgSpeedMps: number | null): string | null {
  if (avgSpeedMps === null || avgSpeedMps === 0) return null;
  // 先四捨五入成整數秒再拆分，避免出現 60 秒
  const secPerKm = Math.round(1000 / avgSpeedMps);
  const seconds = String(secPerKm % 60).padStart(2, '0');
  return `${Math.floor(secPerKm / 60)}'${seconds}"`;
}

export function formatSpeedKmh(avgSpeedMps: number | null): string | null {
  return avgSpeedMps === null ? null : (avgSpeedMps * 3.6).toFixed(1);
}

// 時:分:秒，分與秒補 0（1920 秒 → 0:32:00）
export function formatDuration(totalSec: number): string {
  const hours = Math.floor(totalSec / 3600);
  const minutes = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const seconds = String(Math.round(totalSec % 60)).padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
}

export function formatAscentM(ascentM: number | null): string | null {
  return ascentM === null ? null : String(Math.round(ascentM));
}

// 整數分鐘不帶小數，否則 1 位（1200 秒 → 20、90 秒 → 1.5）
export function formatMinutes(durationSec: number): string {
  const minutes = durationSec / 60;
  return Number.isInteger(minutes) ? String(minutes) : minutes.toFixed(1);
}

export type SpeedBand =
  | { kind: 'below'; maxKmh: number }
  | { kind: 'above'; minKmh: number }
  | { kind: 'between'; minKmh: number; maxKmh: number };

// 速度區間只描述上下限，說明文字由畫面從 locales 取得
export function formatSpeedBand(minKmh: number | null, maxKmh: number | null): SpeedBand {
  if (minKmh === null) return { kind: 'below', maxKmh: maxKmh ?? 0 };
  if (maxKmh === null) return { kind: 'above', minKmh };
  return { kind: 'between', minKmh, maxKmh };
}

function dateTimeParts(at: number, timeZone?: string) {
  // timeZone 沒給時用瀏覽器時區
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';

  return {
    date: `${value('year')}.${value('month')}.${value('day')}`,
    time: `${value('hour')}:${value('minute')}`,
  };
}

export function formatDate(at: number, timeZone?: string): string {
  return dateTimeParts(at, timeZone).date;
}

// 單一時刻：2026.12.10｜07:46
export function formatDateTime(at: number, timeZone?: string): string {
  const { date, time } = dateTimeParts(at, timeZone);
  return `${date}｜${time}`;
}

export function formatTimeRange(startedAt: number, endedAt: number, timeZone?: string): string {
  return `${dateTimeParts(startedAt, timeZone).time} - ${dateTimeParts(endedAt, timeZone).time}`;
}

export function formatDateTimeRange(startedAt: number, endedAt: number, timeZone?: string): string {
  return `${formatDate(startedAt, timeZone)}｜${formatTimeRange(startedAt, endedAt, timeZone)}`;
}
