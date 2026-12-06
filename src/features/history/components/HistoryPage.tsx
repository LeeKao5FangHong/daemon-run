import { useEffect, useRef, useState } from 'react';

import { Switch } from '@/components/Switch';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { zhTW } from '@/locales/zh-TW';

import { useActivities } from '../hooks/useActivities';
import { useDeleteActivities } from '../hooks/useDeleteActivities';
import { useHistoryFilters } from '../hooks/useHistoryFilters';
import { useScrolledDown } from '../hooks/useScrolledDown';
import { useScrollbarWidth } from '../hooks/useScrollbarWidth';
import { useSelection } from '../hooks/useSelection';
import { ActivityGrid } from './ActivityGrid';
import { ActivityList } from './ActivityList';
import { DeleteConfirmDialog } from './DeleteConfirmDialog';
import { BackToTopButton } from './BackToTopButton';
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
  const selection = isSelecting ? { selectedIds, onToggle: toggle } : undefined;

  // 確認畫面開著時，Escape 由對話框處理
  useEffect(() => {
    if (!isSelecting || isConfirming) return;
    const keyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') exit();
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

  function closeConfirm() {
    setIsConfirming(false);
    remove.reset();
  }

  function confirmDelete() {
    remove.mutate([...selectedIds], {
      onSuccess: () => {
        setIsConfirming(false);
        exit();
      },
    });
  }

  // 頁首固定，只有下面的紀錄區捲動
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* 捲軸占掉的寬度，頁首也要讓出來；空白處不擋住下面的點擊 */}
      <div
        data-testid="history-header-frame"
        style={{ paddingRight: scrollbarWidth }}
        className="pointer-events-none shrink-0"
      >
        <HistoryHeader
          viewToggle={<ViewModeToggle viewMode={viewMode} onToggle={toggleViewMode} />}
          // 選取模式下遮罩蓋住的控制項不能操作
          sortMenu={
            <div
              inert={isSelecting}
              className={`ml-auto ${isSelecting ? 'relative z-40 brightness-60' : ''}`}
            >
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
        className={`relative -mt-5.5 min-h-0 lg:mt-0 flex-1 overflow-y-auto overscroll-contain outline-none ${isSelecting ? 'z-30' : ''}`}
      >
        <div className="mx-auto flex w-full max-w-240 flex-col gap-2.5 px-6 pt-8 pb-6 lg:pt-4">
          {/* 在紀錄區最上方，跟著紀錄一起捲走；選取模式下和灰色遮罩一起變暗不能操作 */}
          <div
            ref={hiddenToggleRef}
            data-testid="hidden-toggle-row"
            inert={isSelecting}
            className={isSelecting ? 'brightness-60' : ''}
          >
            <Switch
              label={zhTW.history.showHidden}
              isChecked={filters.includeHidden}
              onChange={(includeHidden) => setFilters({ ...filters, includeHidden })}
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
              isFiltered={filters.type !== null || filters.tagIds.length > 0}
              onClearFilters={() => setFilters({ ...filters, type: null, tagIds: [] })}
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
                isDimmed={isSelecting}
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
      {/* 灰色遮罩：只有紀錄卡、「選取」「刪除」在它上面 */}
      {isSelecting && (
        <div
          data-testid="select-mask"
          aria-hidden="true"
          className="fixed inset-0 z-20 bg-black/40"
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
