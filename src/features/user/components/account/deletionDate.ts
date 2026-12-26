import { setPendingLoginNotice } from '@/features/user/authRoutes';
import { toLocalDate } from '@/lib/timezone';
import { zhTW } from '@/locales/zh-TW';

// 刪除日期依使用者時區顯示「M 月 D 日」（AC-ACC-03）
export function toMonthDay(epochMs: number, timeZone: string): [month: number, day: number] {
  const [, month, day] = toLocalDate(epochMs, timeZone).split('-').map(Number);
  return [month, day];
}

// 申請刪除成功後已自動登出：到登入頁上方顯示刪除日期（AC-ACC-03、AC-ACC-16）
export function showDeletionScheduledNotice(deletionScheduledAt: number, timeZone: string): void {
  setPendingLoginNotice({
    message: zhTW.user.account.deletionScheduled(...toMonthDay(deletionScheduledAt, timeZone)),
    tone: 'success',
  });
}
