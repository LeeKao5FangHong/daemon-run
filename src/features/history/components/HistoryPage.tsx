import { useEffect, useRef, useState, type CSSProperties } from 'react';

import { Switch } from '@/components/Switch';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { useActivities } from '../hooks/useActivities';
import { hasSheetFilters, NO_FILTERS } from '../filters';
import { useDeleteActivities } from '../hooks/useDeleteActivities';
import { useMaxDistance } from '../hooks/useMaxDistance';
import type { ActivityFilters } from '../types';
import { useHistoryFilters } from '../hooks/useHistoryFilters';
import { useScrolledDown } from '../hooks/useScrolledDown';
import { useScrollbarWidth } from '../hooks/useScrollbarWidth';
import { useSelection } from '../hooks/useSelection';
import { ActivityGrid } from './ActivityGrid';
import { ActivityList } from './ActivityList';
import { DeleteConfirmDialog } from './DeleteConfirmDialog';
import { BackToTopButton } from './BackToTopButton';
import { FilterSheet } from './FilterSheet';
import { HistoryEmpty } from './HistoryEmpty';
import { HistorySkeleton } from './HistorySkeleton';
import { HistoryHeader } from './HistoryHeader';
import { InlineError } from './InlineError';
import { LoadMoreArea } from './LoadMoreArea';
import { SortMenu } from './SortMenu';
import { ViewModeToggle } from './ViewModeToggle';

export function HistoryPage() {
  const { filters, setFilters, sort, setSort, viewMode, toggleViewMode } = useHistoryFilters();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const hiddenToggleRef = useRef<HTMLDivElement>(null);
  const scrollbarWidth = useScrollbarWidth(scrollerRef);
  const isScrolledDown = useScrolledDown(hiddenToggleRef, scrollerRef);
  const {
    data,
    isError,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
  } = useActivities(filters, sort);

  const activities = data?.pages.flatMap((page) => page.items) ?? [];

  const { isSelecting, selectedIds, toggleMode, toggle, clear, exit } = useSelection();
  const [isConfirming, setIsConfirming] = useState(false);
  const remove = useDeleteActivities();
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const maxDistance = useMaxDistance();
  const selection = isSelecting ? { selectedIds, onToggle: toggle } : undefined;

  // 確認或篩選畫面開著時，Escape 由對話框處理
  useEffect(() => {
    if (!isSelecting || isConfirming || isFilterOpen) return;
    const keyDown = (event: KeyboardEvent) => {
      // 排序等面板開著時，Escape 只用來收起面板
      const isInDialog = event.target instanceof Element && event.target.closest('dialog');
      if (event.key === 'Escape' && !isInDialog) exit();
    };
    document.addEventListener('keydown', keyDown);
    return () => document.removeEventListener('keydown', keyDown);
  });

  // 只有紀錄區能捲動：焦點不在任何元件上時（進入本頁、刪除完成）移過去，鍵盤才捲得動
  useEffect(() => {
    if (isConfirming || document.activeElement !== document.body) return;
    scrollerRef.current?.focus({ preventScroll: true });
  }, [isConfirming]);

  function scrollToTop() {
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scroller = scrollerRef.current;
    if (!scroller) return;
    if (typeof scroller.scrollTo === 'function') {
      scroller.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    } else {
      scroller.scrollTop = 0;
    }
  }

  // 條件改變後有些紀錄會從畫面消失，清掉選取，避免刪到看不到的紀錄
  function applyFilters(next: ActivityFilters) {
    clear();
    setFilters(next);
  }

  function closeConfirm() {
    setIsConfirming(false);
    remove.reset();
  }

  function confirmDelete() {
    remove.mutate([...selectedIds], {
      onSuccess: () => {
        setIsConfirming(false);
        exit();
        showToast(zhTW.toast.deleted);
      },
    });
  }

  // 頁首固定，只有下面的紀錄區捲動
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* 捲軸占掉的寬度，頁首也要讓出來；空白處不擋住下面的點擊 */}
      <div
        data-testid="history-header-frame"
        style={
          { paddingRight: scrollbarWidth, '--scrollbar': `${scrollbarWidth}px` } as CSSProperties
        }
        className="pointer-events-none shrink-0"
      >
        <HistoryHeader
          keyword={filters.keyword}
          onSearch={(keyword) => applyFilters({ ...filters, keyword })}
          isFilterActive={hasSheetFilters(filters)}
          onOpenFilter={() => setIsFilterOpen(true)}
          viewToggle={<ViewModeToggle viewMode={viewMode} onToggle={toggleViewMode} />}
          sortMenu={
            <div className="ml-auto">
              <SortMenu value={sort} onChange={setSort} />
            </div>
          }
          isSelecting={isSelecting}
          canSelect={activities.length > 0}
          canDelete={selectedIds.size > 0}
          onToggleSelect={toggleMode}
          onClear={clear}
          onDelete={() => setIsConfirming(true)}
        />
      </div>
      {/* 往上拉半顆按鈕，紀錄從第三排按鈕下方通過 */}
      <div
        ref={scrollerRef}
        data-testid="history-scroll"
        tabIndex={-1}
        className="relative -mt-5.5 min-h-0 flex-1 overflow-y-auto overscroll-contain outline-none"
      >
        <div className="mx-auto flex w-full max-w-240 flex-col gap-2.5 px-6 pt-8 pb-6">
          {/* 在紀錄區最上方，跟著紀錄一起捲走 */}
          <div ref={hiddenToggleRef} data-testid="hidden-toggle-row">
            <Switch
              label={zhTW.history.showHidden}
              isCompact
              isChecked={filters.includeHidden}
              onChange={(includeHidden) => {
                applyFilters({ ...filters, includeHidden });
              }}
            />
          </div>
          {!data ? (
            isError ? (
              <ErrorState onRetry={() => void refetch()} />
            ) : (
              <LoadingState>
                <HistorySkeleton viewMode={viewMode} />
              </LoadingState>
            )
          ) : activities.length === 0 ? (
            <HistoryEmpty
              keyword={filters.keyword}
              isFiltered={
                filters.keyword !== '' || filters.tagIds.length > 0 || hasSheetFilters(filters)
              }
              onClearFilters={() => applyFilters({ ...filters, ...NO_FILTERS })}
            />
          ) : (
            <>
              <LoadMoreArea
                batch={data.pages.length}
                scrollerRef={scrollerRef}
                // 下一批失敗後不再自動載入，由使用者重試
                hasMore={hasNextPage && (!isFetchNextPageError || isFetchingNextPage)}
                isEnd={!hasNextPage && !isFetchNextPageError}
                isLoading={isFetchingNextPage}
                onLoadMore={() => void fetchNextPage()}
              >
                {viewMode === 'grid' ? (
                  <ActivityGrid
                    activities={activities}
                    selection={selection}
                    hasDateHeadings={sort === 'default' || sort === 'startAsc'}
                  />
                ) : (
                  <ActivityList
                    activities={activities}
                    selection={selection}
                    hasDateHeadings={sort === 'default' || sort === 'startAsc'}
                  />
                )}
              </LoadMoreArea>
              {isFetchNextPageError && !isFetchingNextPage && (
                <InlineError
                  message={zhTW.history.loadMoreError}
                  onRetry={() => void fetchNextPage()}
                />
              )}
            </>
          )}
        </div>
      </div>
      {isScrolledDown && !isSelecting && (
        <div className="absolute right-6 bottom-6 z-10">
          <BackToTopButton onClick={scrollToTop} />
        </div>
      )}
      {isFilterOpen && (
        <FilterSheet
          filters={filters}
          maxDistanceM={maxDistance.data ?? 0}
          onApply={(next) => {
            applyFilters(next);
            setIsFilterOpen(false);
          }}
          onCancel={() => setIsFilterOpen(false)}
        />
      )}
      <DeleteConfirmDialog
        isOpen={isConfirming}
        count={selectedIds.size}
        isDeleting={remove.isPending}
        hasError={remove.isError}
        onCancel={closeConfirm}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
