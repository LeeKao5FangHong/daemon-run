import { useEffect, useState } from 'react';

import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { zhTW } from '@/locales/zh-TW';

import { useBadges } from '../hooks/useBadges';
import { applyGrant, markBadgesSeen, useNewBadges } from '../newBadgeStore';
import type { Badge, BadgeCategory, BadgeGroup } from '../types';
import { BadgeFilterSheet } from './BadgeFilterSheet';
import { BadgeHeader } from './BadgeHeader';
import { BadgeDetailModal } from './BadgeDetailModal';
import { BadgeGrid } from './BadgeGrid';
import { BadgeSkeleton } from './BadgeSkeleton';
import type { StatusFilter } from './BadgeStatusTabs';
import type { BadgeViewMode } from './BadgeViewToggle';

const copy = zhTW.badge;

const GROUPS: BadgeGroup[] = ['sport', 'record', 'other'];

// 徽章列表（FR-BADGE-01..03）：依類型分區；按鈕篩選取得狀態，類型在「篩選」裡
export function BadgeListPage() {
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [categories, setCategories] = useState<BadgeCategory[]>([]);
  const [viewMode, setViewMode] = useState<BadgeViewMode>('grid');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const { grantedAt, unseenIds } = useNewBadges();
  // 這次進頁面時還沒看過的徽章，放在「新獲得」區；離開再進來就回到原本的分區
  const [newIds] = useState<ReadonlySet<string>>(() => new Set(unseenIds));
  useEffect(() => markBadgesSeen(), []);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const query = keyword.trim();
  const { data, isPending, isError, refetch } = useBadges({ q: query });
  // 收集進度算全部徽章，不受搜尋影響
  const { data: allData } = useBadges({});

  const items = (data?.items ?? []).map((badge) => applyGrant(badge, grantedAt));
  const all = (allData?.items ?? []).map((badge) => applyGrant(badge, grantedAt));
  const selected = items.find((badge) => badge.id === selectedId) ?? null;
  const shown = items.filter(
    (badge) =>
      (status === 'all' || (status === 'earned') === (badge.earnedAt !== null)) &&
      (categories.length === 0 || categories.includes(badge.category)),
  );
  const handleSelect = (badge: Badge) => setSelectedId(badge.id);
  // 還沒看過的只放在「新獲得」區，其他照原本分區；同一區已取得的排前面
  const sections = [
    {
      key: 'new',
      label: copy.newLabel,
      badges: shown.filter((badge) => newIds.has(badge.id)),
    },
    ...GROUPS.map((group) => ({
      key: group,
      label: copy.group[group],
      badges: shown
        .filter((badge) => badge.group === group && !newIds.has(badge.id))
        .toSorted((a, b) => Number(b.earnedAt !== null) - Number(a.earnedAt !== null)),
    })),
  ].filter((section) => section.badges.length > 0);

  // 頁首固定，只有下面的徽章區捲動
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <BadgeHeader
        keyword={keyword}
        onKeywordChange={setKeyword}
        status={status}
        onStatusChange={setStatus}
        isFilterActive={categories.length > 0}
        onOpenFilter={() => setIsFilterOpen(true)}
        viewMode={viewMode}
        onToggleView={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
        earnedCount={all.filter((badge) => badge.earnedAt !== null).length}
        totalCount={all.length}
      />
      {/* 往上拉半顆按鈕，徽章從第三排按鈕下方通過 */}
      <div className="relative -mt-5.5 min-h-0 flex-1 overflow-y-auto overscroll-contain outline-none">
        {/* 最寬與運動紀錄列表相同；視窗變窄時一列放得下的徽章逐張減少 */}
        <div className="mx-auto flex w-full max-w-240 flex-col gap-4 px-4 pt-8 pb-6 sm:px-6">
          {isPending ? (
            <LoadingState>
              <BadgeSkeleton />
            </LoadingState>
          ) : isError && !data ? (
            <ErrorState onRetry={() => void refetch()} />
          ) : items.length === 0 ? (
            <EmptyMessage keyword={query} />
          ) : (
            <>
              {query !== '' && (
                <output className="block text-small text-muted">
                  {copy.matchCount(query, items.length)}
                </output>
              )}
              {shown.length === 0 && <EmptyMessage keyword="" isFiltered />}
              {sections.map(({ key, label, badges }) => (
                <section key={key} aria-label={label} className="flex flex-col gap-3">
                  {/* 小標題，左邊一條分隔線（同紀錄表單的分區標示） */}
                  <h2 className="flex items-center gap-2 text-small font-bold text-muted">
                    <span aria-hidden="true" className="h-px w-6 bg-primary/10" />
                    {label}
                    <span aria-hidden="true" className="h-px flex-1 bg-primary/10" />
                  </h2>
                  <BadgeGrid
                    label={label}
                    badges={badges}
                    onSelect={handleSelect}
                    viewMode={viewMode}
                    newIds={newIds}
                  />
                </section>
              ))}
            </>
          )}
        </div>
      </div>
      {isFilterOpen && (
        <BadgeFilterSheet
          categories={categories}
          onApply={(next) => {
            setCategories(next);
            setIsFilterOpen(false);
          }}
          onCancel={() => setIsFilterOpen(false)}
        />
      )}
      {selected && <BadgeDetailModal badge={selected} onClose={() => setSelectedId(null)} />}
    </div>
  );
}

function EmptyMessage({ keyword, isFiltered = false }: { keyword: string; isFiltered?: boolean }) {
  const isSearching = keyword !== '';
  if (isFiltered) {
    return (
      <output className="flex flex-col items-center gap-2 px-6 py-10 text-center">
        <h2 className="text-title">{copy.noFilterMatch}</h2>
      </output>
    );
  }
  return (
    <output className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <h2 className="text-title">{isSearching ? copy.noMatch(keyword) : copy.emptyTitle}</h2>
      <p className="text-body text-muted">
        {isSearching ? copy.noMatchHint : copy.emptyDescription}
      </p>
    </output>
  );
}
