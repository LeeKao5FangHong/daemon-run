import { zhTW } from '@/locales/zh-TW';
import type { ActivityType } from '@/types/activity';

import { toParts } from './taipeiTime';

// 預設標題「{時段}的{活動類型}」（docs/specs/02-activity「預設標題」）：含下限、不含上限。
// PR #70 的共用版本合併後改用它
export function defaultTitle(type: ActivityType, startedAt: number): string {
  const { hour, minute } = toParts(startedAt);
  const minutes = hour * 60 + minute;
  const { day, dusk, night } = zhTW.record.period;
  const period =
    minutes >= 7 * 60 && minutes < 15 * 60 + 30
      ? day
      : minutes >= 15 * 60 + 30 && minutes < 19 * 60
        ? dusk
        : night;
  return `${period}的${zhTW.activityType[type]}`;
}
