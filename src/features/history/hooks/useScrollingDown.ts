import { useEffect, useState, type RefObject } from 'react';

// 停下超過這段時間、且手指已離開，才算滑完
const IDLE_MS = 100;

// 使用者是否正在往下滑（滾動、滾輪或手指往上拖曳）
export function useScrollingDown(scrollerRef: RefObject<HTMLElement | null>) {
  const [isScrollingDown, setIsScrollingDown] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const scroller = scrollerRef.current;
    let scrollTop = scroller?.scrollTop ?? 0;
    let touchY: number | null = null;
    let dragging = false;

    const settle = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setIsScrollingDown(false), IDLE_MS);
    };
    const mark = () => {
      setIsScrollingDown(true);
      if (dragging) clearTimeout(timer);
      else settle();
    };

    const scroll = () => {
      const next = scroller?.scrollTop ?? 0;
      if (next > scrollTop) mark();
      else if (next < scrollTop) setIsScrollingDown(false);
      scrollTop = next;
    };
    const wheel = (event: WheelEvent) => {
      if (event.deltaY > 0) mark();
    };
    const touchStart = (event: TouchEvent) => {
      touchY = event.touches[0].clientY;
    };
    const touchMove = (event: TouchEvent) => {
      const next = event.touches[0].clientY;
      if (touchY !== null && next < touchY) {
        dragging = true;
        setIsDragging(true);
        mark();
      }
      touchY = next;
    };
    const touchEnd = () => {
      touchY = null;
      if (!dragging) return;
      dragging = false;
      setIsDragging(false);
      settle();
    };

    scroller?.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('wheel', wheel, { passive: true });
    window.addEventListener('touchstart', touchStart, { passive: true });
    window.addEventListener('touchmove', touchMove, { passive: true });
    window.addEventListener('touchend', touchEnd);
    window.addEventListener('touchcancel', touchEnd);
    return () => {
      clearTimeout(timer);
      scroller?.removeEventListener('scroll', scroll);
      window.removeEventListener('wheel', wheel);
      window.removeEventListener('touchstart', touchStart);
      window.removeEventListener('touchmove', touchMove);
      window.removeEventListener('touchend', touchEnd);
      window.removeEventListener('touchcancel', touchEnd);
    };
  }, [scrollerRef]);

  return { isScrollingDown, isDragging };
}
