import { Fragment } from 'react';

import { Skeleton } from '@/components/Skeleton';

import type { ViewMode } from '../types';

// 與載入後的紀錄卡同尺寸（手機 390 px 寬量測：清單卡 113 px、圖鑑卡約 199 px），載入完版面不跳動
const LIST_CARD = 'h-28.25 rounded-card';
const GRID_CARD = 'h-49.75 rounded-card';

// 假的每日分組：每個數字是那一天的卡片數，載入畫面排滿整個畫面（沒有資料也一樣）
const LIST_DAYS = [4, 4, 4];
const GRID_DAYS = [3, 2, 4, 3];

type HistorySkeletonProps = {
  viewMode: ViewMode;
};

function Heading() {
  return (
    <div className="w-16">
      <Skeleton shimmer className="h-5 rounded-full" />
    </div>
  );
}

// 紀錄區載入中的骨架：版面與載入後相同。清單電腦版兩欄、日期標題佔整列；圖鑑手機兩欄、電腦四欄
export function HistorySkeleton({ viewMode }: HistorySkeletonProps) {
  if (viewMode === 'grid') {
    return (
      <div className="grid grid-cols-2 gap-x-4.5 gap-y-3 lg:grid-cols-4">
        {GRID_DAYS.flatMap((count, day) =>
          Array.from({ length: count }, (_, index) => (
            <div key={`${day}-${index}`} className="flex min-w-0 flex-col gap-2.5">
              {/* 只有每天的第一張卡有標題；其他卡保留同高的空白，卡片才會對齊 */}
              <div className="h-5">{index === 0 && <Heading />}</div>
              <Skeleton shimmer className={GRID_CARD} />
            </div>
          )),
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2">
      {LIST_DAYS.map((count, day) => (
        <Fragment key={day}>
          <div className="h-5 lg:col-span-2">
            <Heading />
          </div>
          {Array.from({ length: count }, (_, index) => (
            <Skeleton key={index} shimmer className={LIST_CARD} />
          ))}
        </Fragment>
      ))}
    </div>
  );
}
