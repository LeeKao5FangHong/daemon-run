import { zhTW } from '@/locales/zh-TW';
import type { ActivityType } from '@/types/activity';

import { ActivityIcon } from './ActivityIcon';

type ActivityTagProps = {
  type: ActivityType;
};

const COLOR_CLASS = {
  walk: 'bg-activity-walk',
  run: 'bg-activity-run',
  ride: 'bg-activity-ride',
};

// 同時顯示圖示、文字與代表色
export function ActivityTag({ type }: ActivityTagProps) {
  return (
    <span
      className={`inline-flex h-8.5 items-center gap-1 rounded-full border-thin border-primary px-3 text-small font-bold text-primary ${COLOR_CLASS[type]}`}
    >
      <ActivityIcon type={type} />
      {zhTW.activityType[type]}
    </span>
  );
}
