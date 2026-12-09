import { useState } from 'react';

import { zhTW } from '@/locales/zh-TW';

import type { ActivitySummary, Selection } from '../types';
import { ActivityCard } from './ActivityCard';
import { headingBefore } from './dateHeading';

type ActivityGridProps = {
  activities: ActivitySummary[];
  selection?: Selection;
  // 日期標題與分隔線；只在依日期排序時開啟
  hasDateHeadings?: boolean;
};

// 換日的卡片左邊畫垂直分隔線（畫在 18 px 間距中央，左右各留 8 px）；那張卡在列首時不畫。
// 手機兩欄、電腦四欄，所以兩種寬度各自判斷
function dividerClass(index: number): string {
  return [
    'before:absolute before:inset-y-0 before:-left-2.5 before:w-0.5 before:bg-line',
    index % 2 === 0 ? 'max-lg:before:hidden' : '',
    index % 4 === 0 ? 'lg:before:hidden' : 'lg:before:block',
  ].join(' ');
}

// 手機兩欄、電腦四欄（FR-HIST-11）；換日期不換行，標題在該日第一張卡上方
export function ActivityGrid({
  activities,
  selection,
  hasDateHeadings = false,
}: ActivityGridProps) {
  const [now] = useState(Date.now);

  return (
    <ul
      aria-label={zhTW.history.gridLabel}
      className="grid grid-cols-2 gap-x-4.5 gap-y-3 lg:grid-cols-4"
    >
      {activities.map((activity, index) => {
        const heading = hasDateHeadings ? headingBefore(activities, index, now) : null;
        return (
          <li
            key={activity.id}
            className={`relative flex min-w-0 flex-col gap-2.5 ${heading !== null && index > 0 ? dividerClass(index) : ''}`}
          >
            {hasDateHeadings &&
              (heading !== null ? (
                <h2 className="h-5 text-small font-bold">{heading}</h2>
              ) : (
                // 沒有標題的卡也留同高的位置，才會與同列對齊
                <div aria-hidden="true" className="h-5" />
              ))}
            <ActivityCard activity={activity} selection={selection} />
          </li>
        );
      })}
    </ul>
  );
}
