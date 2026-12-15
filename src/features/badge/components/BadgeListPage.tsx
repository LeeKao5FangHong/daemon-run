import { useEffect, useState, type UIEvent } from 'react';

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
// 收集進度的高度，以及圓圈整個捲出去的距離（上方留白 5 ＋ 圓圈 112）；之後才在標題右邊顯示數值
const CARD_HEIGHT = 136;
const RING_GONE = 117;

// 徽章列表（FR-BADGE-01..03）：依類型分區；按鈕篩選取得狀態，類型在「篩選」裡
export function BadgeListPage() {
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [categories, setCategories] = useState<BadgeCategory[]>([]);
  const [viewMode, setViewMode] = useState<BadgeViewMode>('grid');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isCollapsed, setCollapsed] = useState(false);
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

  // 收掉的高度直接寫在捲動區上，每一格捲動都跟得上，不用重新渲染
  const handleScroll = (event: UIEvent<HTMLDivElement>) => {
    const { scrollTop, style } = event.currentTarget;
    const collapse = Math.min(Math.max(scrollTop, 0), CARD_HEIGHT);
    style.setProperty('--collapse', `${collapse}px`);
    style.setProperty('--fade', `${Math.max(0, 1 - collapse / RING_GONE)}`);
    setCollapsed(collapse >= RING_GONE);
  };

  // 整頁一起捲動，頁首的上半部捲走後停在頂端
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* 墊在捲動區後面、固定不動的天空藍（bg-sky-morning 最上緣的顏色，高度同展開的頁首）。
          頁首被頂端彈跳拉開、或收合的底色慢半拍時，露出的是天空而不是頁面底色 */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-72 bg-sky-top" />
      <div
        data-testid="badge-scroller"
        onScroll={handleScroll}
        className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain outline-none"
      >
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
          isCollapsed={isCollapsed}
        />
        {/* 最寬與運動紀錄列表相同；視窗變窄時一列放得下的徽章逐張減少 */}
        {/* 往上拉半顆按鈕，徽章從第三排按鈕下方通過。整寬鋪頁面底色，蓋住後面的漸層 */}
        <div className="-mt-5.5 flex-1 shrink-0 bg-cream">
          {/* 最寬與運動紀錄列表相同；視窗變窄時一列放得下的徽章逐張減少 */}
          <div className="relative mx-auto flex w-full max-w-240 flex-col gap-4 px-4 pt-8 pb-6 sm:px-6">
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
