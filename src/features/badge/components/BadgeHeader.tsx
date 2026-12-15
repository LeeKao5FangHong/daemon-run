import { useEffect, useRef } from 'react';

import { HeaderScenery } from '@/components/HeaderScenery';
import { PageTitleRow } from '@/components/PageTitleRow';
import { useGoBack } from '@/hooks/useGoBack';
import { zhTW } from '@/locales/zh-TW';

import { collectPercent } from '../collectPercent';
import { BadgeCollectCard } from './BadgeCollectCard';
import { BadgeSearchInput } from './BadgeSearchInput';
import { BadgeStatusTabs, type StatusFilter } from './BadgeStatusTabs';
import { BadgeViewToggle, type BadgeViewMode } from './BadgeViewToggle';

type BadgeHeaderProps = {
  keyword: string;
  onKeywordChange: (keyword: string) => void;
  status: StatusFilter;
  onStatusChange: (status: StatusFilter) => void;
  isFilterActive: boolean;
  onOpenFilter: () => void;
  viewMode: BadgeViewMode;
  onToggleView: () => void;
  earnedCount: number;
  totalCount: number;
  // 往下看徽章時收起收集進度，百分比改放在標題右邊
  isCollapsed: boolean;
};

// 版面依運動紀錄列表的頁首（HistoryHeader）：漸層與風景、標題列、搜尋列、第三排按鈕；
// 第三排的「建立」「選取」「排序」換成徽章的類型按鈕。放在捲動區裡：收集進度跟著捲上去，
// 其餘固定在頂端（-top-34 是收集進度的高度）
export function BadgeHeader({
  keyword,
  onKeywordChange,
  status,
  onStatusChange,
  isFilterActive,
  onOpenFilter,
  viewMode,
  onToggleView,
  earnedCount,
  totalCount,
  isCollapsed,
}: BadgeHeaderProps) {
  // 回上一頁（例如結算頁）；直接開網址時回首頁
  const goBack = useGoBack('/');
  // 頁首雖然放在捲動區裡，在標題列、搜尋列與分類按鈕上滑不捲動（收集進度那一區可以）：
  // 觸控用 touch-none，滾輪在這裡擋掉（保留縮放）。
  // React 的 onWheel 是 passive，擋不住，所以自己掛
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const header = headerRef.current;
    const block = (event: WheelEvent) => {
      const isFixed = (event.target as Element).closest('[data-no-scroll]');
      if (isFixed && !event.ctrlKey) event.preventDefault();
    };
    header?.addEventListener('wheel', block, { passive: false });
    return () => header?.removeEventListener('wheel', block);
  }, []);

  // 只有漸層部分有底色，徽章捲動時從第三排按鈕下方通過；透明處不擋點擊
  return (
    <header ref={headerRef} className="pointer-events-none sticky -top-34 z-10 w-full shrink-0">
      <div
        aria-hidden="true"
        className="pointer-events-auto absolute top-(--collapse,0px) right-0 bottom-5.5 left-0 overflow-hidden bg-sky-morning lg:[--peak-height:92px]"
      >
        <HeaderScenery />
      </div>
      <div className="relative mx-auto flex w-full max-w-240 flex-col px-6">
        {/* 標題列一直留在頂端；左右撐滿欄寬，電腦版標題的位置才算得對 */}
        <div data-no-scroll className="sticky top-0 z-10 -mx-6 touch-none px-6">
          <PageTitleRow
            // 手機版右側讓出通知與選單按鈕，高度與它們所在的頁首相同
            className="pointer-events-auto max-lg:h-18 max-lg:pr-23"
            hideBackOnDesktop
            onBack={goBack}
            title={
              // 標題文字和百分比膠囊上下置中對齊
              <span className="inline-flex items-center gap-1.5 align-top">
                {zhTW.badge.title}
                {isCollapsed && (
                  <span className="inline-block animate-fade-in rounded-full bg-surface px-2 text-small font-bold leading-7 tabular-nums">
                    {`${zhTW.badge.progressShort} ${collectPercent(earnedCount, totalCount)}%`}
                  </span>
                )}
              </span>
            }
          />
        </div>
        {/* 跟著捲動往上收，同時淡出，不和標題疊字 */}
        <div data-testid="collect-card" className="opacity-(--fade,1)">
          <BadgeCollectCard earned={earnedCount} total={totalCount} />
        </div>
        <div data-no-scroll className="flex touch-none flex-col">
          <div className="pointer-events-auto flex items-center gap-2.5">
            <BadgeSearchInput
              value={keyword}
              onChange={onKeywordChange}
              isFilterActive={isFilterActive}
              onOpenFilter={onOpenFilter}
            />
            <BadgeViewToggle viewMode={viewMode} onToggle={onToggleView} />
          </div>
          <div className="pointer-events-auto mt-4 flex items-center gap-2">
            <BadgeStatusTabs value={status} onChange={onStatusChange} />
          </div>
        </div>
      </div>
    </header>
  );
}
