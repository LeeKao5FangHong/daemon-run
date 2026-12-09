import { useState } from 'react';

import { zhTW } from '@/locales/zh-TW';

import type { ActivitySummary, Selection } from '../types';
import { ActivityListItem } from './ActivityListItem';
import { headingBefore } from './dateHeading';

type ActivityListProps = {
  activities: ActivitySummary[];
  selection?: Selection;
  // 電腦版依日期分組的標題；只在依日期排序時開啟
  hasDateHeadings?: boolean;
};

export function ActivityList({
  activities,
  selection,
  hasDateHeadings = false,
}: ActivityListProps) {
  const [now] = useState(Date.now);
  // 電腦版兩欄；日期標題佔整列，不同日期的卡片不會排在同一列
  return (
    <ul
      aria-label={zhTW.history.listLabel}
      className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2"
    >
      {activities.map((activity, index) => {
        const heading = hasDateHeadings ? headingBefore(activities, index, now) : null;
        return (
          <li key={activity.id} className="contents">
            {heading && <h2 className="h-5 text-small font-bold lg:col-span-2">{heading}</h2>}
            <div className="min-w-0">
              <ActivityListItem activity={activity} selection={selection} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
