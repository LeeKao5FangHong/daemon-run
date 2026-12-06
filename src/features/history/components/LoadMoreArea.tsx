import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';

import { ArrowDownIcon } from '@/components/icons/ArrowDownIcon';
import { zhTW } from '@/locales/zh-TW';

import { usePullRebound } from '../hooks/usePullRebound';
import { useScrollingDown } from '../hooks/useScrollingDown';
import { LoadMoreTrigger } from './LoadMoreTrigger';

// 滑完後先讓回彈與轉圈被看到，再要求下一批
const LOAD_DELAY_MS = 1000;
// 到底後箭頭最多再停這麼久；手指按著拖曳時除外
const ARROW_LINGER_MS = 300;
// 回彈動畫長度（index.css 的 --animate-rebound），結束後提示淡出
const REBOUND_MS = 700;
// 在底部再往下拉超過這個距離（px）才回彈並顯示「已經到底」；距底部這個距離內算在底部
const PULL_THRESHOLD_PX = 30;
const NEAR_BOTTOM_PX = 40;
// 停手超過這段時間算下一次拉動
const GESTURE_IDLE_MS = 250;

type LoadMoreAreaProps = {
  // 目前已載入的批數，用來分辨是不是新的底部
  batch: number;
  // 紀錄的捲動區
  scrollerRef: RefObject<HTMLElement | null>;
  hasMore: boolean;
  // 已載入全部紀錄（沒有下一批，也不是載入失敗）
  isEnd?: boolean;
  isLoading: boolean;
  // 灰色遮罩上的提示改用淺色字
  isDimmed?: boolean;
  onLoadMore: () => void;
  children: ReactNode;
};

// 列表與底部提示：往下滑時顯示箭頭，滑到底並停下後回彈、轉圈，接著載入下一批（FR-HIST-02）
export function LoadMoreArea({
  batch,
  scrollerRef,
  hasMore,
  isEnd = false,
  isLoading,
  isDimmed = false,
  onLoadMore,
  children,
}: LoadMoreAreaProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [reachedBatch, setReachedBatch] = useState<number | null>(null);
  const isWaiting = reachedBatch === batch;
  const { isScrollingDown, isDragging } = useScrollingDown(scrollerRef);
  const [lingeredBatch, setLingeredBatch] = useState<number | null>(null);
  // 慣性滾動會持續送出事件，超過停留時間就不再當成正在滑
  const isSwiping = isScrollingDown && (isDragging || lingeredBatch !== batch);
  // 已到底且滑完（或請求已送出）才進入載入畫面
  const isSpinning = hasMore && (isLoading || (isWaiting && !isSwiping));
  // 沒有更多資料時，在底部再往下拉超過一段距離就回彈並顯示提示
  const [isBounceRequested, setIsBounceRequested] = useState(false);
  const isBouncing = isEnd && isBounceRequested;
  const showArrow = isSwiping && !isLoading;

  usePullRebound(ref, scrollerRef);

  useEffect(() => {
    if (!isWaiting) return;
    const timer = setTimeout(() => setLingeredBatch(batch), ARROW_LINGER_MS);
    return () => clearTimeout(timer);
  }, [isWaiting, batch]);

  const bouncingRef = useRef(false);
  useEffect(() => {
    bouncingRef.current = isBouncing;
  });

  useEffect(() => {
    if (!isEnd) return;
    let pulled = 0;
    let fired = false;
    let touchY: number | null = null;
    let idle: ReturnType<typeof setTimeout> | undefined;
    const reset = () => {
      clearTimeout(idle);
      pulled = 0;
      fired = false;
    };
    const pull = (distance: number) => {
      const scroller = scrollerRef.current;
      if (!scroller) return;
      const rest = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
      if (distance <= 0 || rest >= NEAR_BOTTOM_PX) return reset();
      pulled += distance;
      clearTimeout(idle);
      idle = setTimeout(reset, GESTURE_IDLE_MS);
      // 一次拉動只回彈一次；回彈途中不重複觸發
      if (!fired && pulled >= PULL_THRESHOLD_PX && !bouncingRef.current) {
        fired = true;
        setIsBounceRequested(true);
      }
    };
    const wheel = (event: WheelEvent) => pull(event.deltaY);
    const touchStart = (event: TouchEvent) => {
      touchY = event.touches[0].clientY;
    };
    const touchMove = (event: TouchEvent) => {
      const next = event.touches[0].clientY;
      if (touchY !== null) pull(touchY - next);
      touchY = next;
    };
    const touchEnd = () => {
      touchY = null;
      reset();
    };
    window.addEventListener('wheel', wheel, { passive: true });
    window.addEventListener('touchstart', touchStart, { passive: true });
    window.addEventListener('touchmove', touchMove, { passive: true });
    window.addEventListener('touchend', touchEnd);
    window.addEventListener('touchcancel', touchEnd);
    return () => {
      clearTimeout(idle);
      window.removeEventListener('wheel', wheel);
      window.removeEventListener('touchstart', touchStart);
      window.removeEventListener('touchmove', touchMove);
      window.removeEventListener('touchend', touchEnd);
      window.removeEventListener('touchcancel', touchEnd);
    };
  }, [isEnd, scrollerRef]);

  useEffect(() => {
    if (!isBouncing) return;
    const timer = setTimeout(() => setIsBounceRequested(false), REBOUND_MS);
    return () => clearTimeout(timer);
  }, [isBouncing]);

  const loadRef = useRef(onLoadMore);
  useEffect(() => {
    loadRef.current = onLoadMore;
  });

  useEffect(() => {
    if (!isSpinning || isLoading) return;
    const timer = setTimeout(() => loadRef.current(), LOAD_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isSpinning, isLoading]);

  return (
    <div
      ref={ref}
      data-testid="load-more-area"
      className={`relative flex flex-col gap-2.5 ${isSpinning || isBouncing ? 'animate-rebound motion-reduce:animate-none' : ''}`}
    >
      {children}
      {hasMore && (
        <output
          className={`flex flex-col items-center gap-2 pt-3 pb-4 text-center text-small ${isDimmed ? 'text-surface' : ''}`}
        >
          <span>{zhTW.history.reachedBottom}</span>
          {/* 固定高度，切換箭頭與轉圈時版面不跳動 */}
          <span aria-hidden="true" className="flex h-8 items-center">
            {showArrow ? (
              <span data-testid="scroll-arrow">
                <ArrowDownIcon className="size-6 animate-arrow-bounce motion-reduce:animate-none" />
              </span>
            ) : (
              isSpinning && (
                <span
                  data-testid="loading-spinner"
                  className="size-6 animate-spin rounded-full border-2 border-line border-t-primary motion-reduce:animate-none"
                />
              )
            )}
          </span>
        </output>
      )}
      {/* 全部載入後：提示不佔版面，只在回彈時從最後一筆下方露出 */}
      {isEnd && (
        <output
          className={`pointer-events-none absolute inset-x-0 top-full mt-1 text-center text-small transition-opacity duration-200 ${isDimmed ? 'text-surface' : ''} ${isBouncing ? 'opacity-100' : 'opacity-0'}`}
        >
          <span>{zhTW.history.endReached}</span>
        </output>
      )}
      {hasMore && !isWaiting && !isLoading && (
        <LoadMoreTrigger key={batch} onVisible={() => setReachedBatch(batch)} />
      )}
    </div>
  );
}
