import { useEffect, type RefObject } from 'react';

import { prefersStillness } from '@/lib/motion';

// 阻尼：畫面只移動手指距離的一部分，且有上限
const RESISTANCE = 0.4;
const MAX_PULL_PX = 96;
const SPRING = 'translate 450ms cubic-bezier(0.34, 1.56, 0.64, 1)';

function isAtBottom(scroller: HTMLElement | null) {
  return !!scroller && scroller.clientHeight + scroller.scrollTop >= scroller.scrollHeight - 2;
}

// 在紀錄區底部往上拉時讓內容跟著手指移動，放開後彈回
export function usePullRebound(
  ref: RefObject<HTMLElement | null>,
  scrollerRef: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    let origin: number | null = null;

    const release = () => {
      origin = null;
      const element = ref.current;
      if (!element?.style.translate) return;
      element.style.transition = SPRING;
      element.style.translate = '';
    };

    const start = (event: TouchEvent) => {
      origin = isAtBottom(scrollerRef.current) ? event.touches[0].clientY : null;
    };

    const move = (event: TouchEvent) => {
      const element = ref.current;
      if (!element || event.touches.length !== 1) return;
      if (prefersStillness()) return;
      if (!isAtBottom(scrollerRef.current)) {
        release();
        return;
      }
      const y = event.touches[0].clientY;
      // 手指往回超過起點時，從目前位置重新起算
      origin = origin === null ? y : Math.max(origin, y);
      const offset = Math.min(MAX_PULL_PX, Math.round((origin - y) * RESISTANCE));
      element.style.transition = 'none';
      element.style.translate = offset > 0 ? `0px -${offset}px` : '';
    };

    window.addEventListener('touchstart', start, { passive: true });
    window.addEventListener('touchmove', move, { passive: true });
    window.addEventListener('touchend', release);
    window.addEventListener('touchcancel', release);
    return () => {
      window.removeEventListener('touchstart', start);
      window.removeEventListener('touchmove', move);
      window.removeEventListener('touchend', release);
      window.removeEventListener('touchcancel', release);
    };
  }, [ref, scrollerRef]);
}
