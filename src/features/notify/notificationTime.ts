import { zhTW } from '@/locales/zh-TW';

const text = zhTW.notify;
const DAY_MS = 24 * 60 * 60 * 1000;

export type NotificationGroup = 'today' | 'week' | 'earlier';

function startOfDay(at: number): number {
  return new Date(at).setHours(0, 0, 0, 0);
}

// shortcut: 用瀏覽器時區；#30 提供個人資料時區後改用它（NFR-COM-10）
export function groupOf(at: number, now = Date.now()): NotificationGroup {
  const today = startOfDay(now);
  if (at >= today) return 'today';
  // 週一為一週的開始
  const monday = today - ((new Date(now).getDay() + 6) % 7) * DAY_MS;
  return at >= monday ? 'week' : 'earlier';
}

export function formatNotificationTime(at: number, now = Date.now()): string {
  const group = groupOf(at, now);
  if (group === 'today') {
    const minutes = Math.floor((now - at) / 60_000);
    if (minutes < 1) return text.justNow;
    return minutes < 60 ? text.minutesAgo(minutes) : text.hoursAgo(Math.floor(minutes / 60));
  }
  const options: Intl.DateTimeFormatOptions =
    group === 'week'
      ? { weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }
      : { month: 'numeric', day: 'numeric' };
  return new Intl.DateTimeFormat('zh-TW', options).format(at);
}
