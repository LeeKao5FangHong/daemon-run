import { useEffect, useRef, useState, type RefObject } from 'react';

// 回彈動畫長度（index.css 的 --animate-rebound），結束後提示淡出
const REBOUND_MS = 700;
// 在底部再往下拉超過這個距離（px）才回彈；距底部這個距離內算在底部
const PULL_THRESHOLD_PX = 30;
const NEAR_BOTTOM_PX = 40;
// 停手超過這段時間算下一次拉動
const GESTURE_IDLE_MS = 250;

// 清單到底後再往下拉（滾輪或手指）時回傳 true 一小段時間，用來回彈並顯示結尾提示
export function useEndBounce(scrollerRef: RefObject<HTMLElement | null>, isEnd: boolean) {
  const [isRequested, setRequested] = useState(false);
  const isBouncing = isEnd && isRequested;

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
        setRequested(true);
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
    const timer = setTimeout(() => setRequested(false), REBOUND_MS);
    return () => clearTimeout(timer);
  }, [isBouncing]);

  return isBouncing;
}
