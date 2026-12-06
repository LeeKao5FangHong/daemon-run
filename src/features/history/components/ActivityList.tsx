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
  return (
    <ul aria-label={zhTW.history.listLabel} className="flex flex-col gap-2.5">
      {activities.map((activity, index) => {
        const heading = hasDateHeadings ? headingBefore(activities, index, now) : null;
        return (
          <li key={activity.id} className="contents">
            {heading && <h2 className="h-5 text-small font-bold">{heading}</h2>}
            <div>
              <ActivityListItem activity={activity} selection={selection} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
