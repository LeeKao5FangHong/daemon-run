import { Skeleton } from '@/components/Skeleton';

import type { ViewMode } from '../types';

// 與載入後的紀錄卡同尺寸（手機 390 px 寬量測：清單卡 113 px、圖鑑卡約 199 px），載入完版面不跳動
const LIST_CARD = 'h-28.25 rounded-card';
const GRID_CARD = 'h-49.75 rounded-card';

type HistorySkeletonProps = {
  viewMode: ViewMode;
};

// 紀錄區載入中的骨架：日期標題加幾張卡片
export function HistorySkeleton({ viewMode }: HistorySkeletonProps) {
  if (viewMode === 'grid') {
    return (
      <div className="grid grid-cols-2 gap-x-4.5 gap-y-3 lg:grid-cols-4">
        {[true, false, true, false].map((hasHeading, index) => (
          <div key={index} className="flex min-w-0 flex-col gap-2.5">
            {/* 沒有標題的格子保留同高的空白，卡片才會對齊 */}
            <div className="h-5">
              {hasHeading && (
                <div className="w-16">
                  <Skeleton className="h-5 rounded-full" />
                </div>
              )}
            </div>
            <Skeleton className={GRID_CARD} />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="h-5">
        <div className="w-16">
          <Skeleton className="h-5 rounded-full" />
        </div>
      </div>
      <Skeleton className={LIST_CARD} />
      <Skeleton className={LIST_CARD} />
      <Skeleton className={LIST_CARD} />
    </div>
  );
}
