import { useContext, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';

import { ButtonHint } from '@/components/EntryGuide';
import { RecentlyDeletedHintContext } from '@/components/entryGuideContext';
import { TrashIcon } from '@/components/icons/TrashIcon';
import { requestEntryGuide } from '@/lib/entryGuideStore';
import { prefersStillness } from '@/lib/motion';
import { Switch } from '@/components/Switch';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { useActivities } from '../hooks/useActivities';
import { hasSheetFilters, NO_FILTERS } from '../filters';
import { useDeleteActivities } from '../hooks/useDeleteActivities';
import { useRestoreActivities } from '../hooks/useRestoreActivities';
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

// isDeletedView：同一個版面顯示「最近刪除」（FR-EDIT-08），沒有「建立」，選取後的動作是還原
export function HistoryPage({ isDeletedView = false }: { isDeletedView?: boolean }) {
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
  } = useActivities(filters, sort, isDeletedView);

  const activities = data?.pages.flatMap((page) => page.items) ?? [];

  const { isSelecting, selectedIds, toggleMode, toggle, clear, exit } = useSelection();
  const [isConfirming, setIsConfirming] = useState(false);
  const remove = useDeleteActivities();
  const restore = useRestoreActivities();
  const deletedHint = useContext(RecentlyDeletedHintContext);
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
    const reduceMotion = prefersStillness();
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
        requestEntryGuide('recentlyDeleted');
      },
    });
  }

  // 還原沒有危險，不另外確認
  function restoreSelected() {
    restore.mutate([...selectedIds], {
      onSuccess: () => {
        exit();
        showToast(zhTW.history.restored);
      },
      onError: () => showToast(zhTW.history.restoreError),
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
          // 電腦版才有：手機版的入口在側邊選單最下方
          recentlyDeletedLink={
            !isDeletedView && (
              <div className="pointer-events-auto relative hidden lg:block">
                <Link
                  to="/history/deleted"
                  data-sfx="button"
                  data-tour="recently-deleted"
                  className={`focus-ring press-bounce inline-flex h-11 items-center justify-center gap-1.5 rounded-full border-[1.5px] px-4 text-body whitespace-nowrap shadow-chip hover:shadow-hover ${deletedHint ? 'border-primary bg-lime font-bold night:text-ink' : 'border-transparent bg-surface'}`}
                >
                  <TrashIcon className="size-5.5" />
                  {zhTW.history.recentlyDeleted}
                </Link>
                {deletedHint && <ButtonHint {...deletedHint} />}
              </div>
            )
          }
          sortMenu={
            <div className="ml-auto flex items-center gap-4">
              <SortMenu value={sort} onChange={setSort} />
            </div>
          }
          isSelecting={isSelecting}
          canSelect={activities.length > 0}
          canDelete={selectedIds.size > 0 && !restore.isPending}
          onToggleSelect={toggleMode}
          onClear={clear}
          onDelete={isDeletedView ? restoreSelected : () => setIsConfirming(true)}
          isDeletedView={isDeletedView}
          selectedCount={selectedIds.size}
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
          <div
            ref={hiddenToggleRef}
            data-testid="hidden-toggle-row"
            className="flex items-center justify-end gap-3"
          >
            <Switch
              label={zhTW.history.showHidden}
              isCompact
              isChecked={filters.includeHidden}
              onChange={(includeHidden) => {
                applyFilters({ ...filters, includeHidden });
              }}
            />
          </div>
          {/* 導覽測試亮出的範圍：從第一個日期標題開始 */}
          <div data-tour="history-list" className="flex flex-col gap-2.5">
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
                isDeletedView={isDeletedView}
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
