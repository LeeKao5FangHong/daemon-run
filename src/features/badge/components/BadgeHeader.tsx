import { useNavigate } from 'react-router';

import { HeaderScenery } from '@/components/HeaderScenery';
import { PageTitleRow } from '@/components/PageTitleRow';
import { zhTW } from '@/locales/zh-TW';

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
};

// 版面依運動紀錄列表的頁首（HistoryHeader）：漸層與風景、標題列、搜尋列、第三排按鈕；
// 第三排的「建立」「選取」「排序」換成徽章的類型按鈕。在捲動區之外，不會跟著移動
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
}: BadgeHeaderProps) {
  const navigate = useNavigate();

  // 只有漸層部分有底色，徽章捲動時從第三排按鈕下方通過；透明處不擋點擊
  return (
    <header className="pointer-events-none relative z-10 w-full shrink-0">
      <div
        aria-hidden="true"
        className="pointer-events-auto absolute top-0 right-0 bottom-5.5 left-0 overflow-hidden bg-sky-morning lg:[--peak-height:92px]"
      >
        <HeaderScenery />
      </div>
      <div className="relative mx-auto flex w-full max-w-240 flex-col px-6">
        <PageTitleRow
          // 手機版右側讓出通知與選單按鈕，高度與它們所在的頁首相同
          className="pointer-events-auto max-lg:h-18 max-lg:pr-26 lg:max-[74rem]:pl-28"
          hideBackOnDesktop
          onBack={() => void navigate('/')}
          title={zhTW.badge.title}
        />
        <BadgeCollectCard earned={earnedCount} total={totalCount} />
        <div className="flex flex-col">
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
