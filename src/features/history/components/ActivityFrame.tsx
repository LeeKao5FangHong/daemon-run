import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { zhTW } from '@/locales/zh-TW';

import { formatDate } from '@/lib/formatActivity';

import type { ActivitySummary, Selection } from '../types';

type ActivityFrameProps = {
  activity: ActivitySummary;
  // 有值代表選取模式
  selection?: Selection;
  className: string;
  children: ReactNode;
};

// 按下時縮小、放開時輕輕彈回（只有彈跳，沒有其他變化）；減少動態效果時不動
const BOUNCE = 'transition-[scale] duration-250 ease-bounce motion-reduce:transition-none';

// 紀錄卡外框：平常是開啟詳情的連結，選取模式改為選中與取消
export function ActivityFrame({ activity, selection, className, children }: ActivityFrameProps) {
  // 最近刪除的紀錄沒有詳情頁（已刪除回 404），不是連結
  if (!selection && activity.remainingDays !== undefined) {
    return <div className={className}>{children}</div>;
  }

  if (!selection) {
    return (
      <Link
        to={`/history/${activity.id}`}
        className={`focus-ring hover:shadow-hover press-bounce ${className}`}
      >
        {children}
      </Link>
    );
  }

  const isSelected = selection.selectedIds.has(activity.id);

  return (
    <div className="group relative h-full">
      <div
        className={`${className} ${BOUNCE} group-active:scale-97 motion-reduce:group-active:scale-100 ${isSelected ? 'inset-ring-2 inset-ring-primary' : 'opacity-70'}`}
      >
        {children}
      </div>
      {/* 蓋滿整張卡的按鈕 */}
      <button
        type="button"
        aria-pressed={isSelected}
        aria-label={`${zhTW.history.selectRecord(activity.title)}，${formatDate(activity.startedAt)}`}
        onClick={() => selection.onToggle(activity.id)}
        className="focus-ring absolute inset-0 cursor-pointer rounded-card"
      />
    </div>
  );
}
