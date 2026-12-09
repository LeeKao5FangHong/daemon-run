import { useEffect, useState, type RefObject } from 'react';

// 紀錄區最上方的元素（顯示已隱藏開關）是否已捲出畫面；捲走就代表往下滑了
export function useScrolledDown(
  topRef: RefObject<HTMLElement | null>,
  scrollerRef: RefObject<HTMLElement | null>,
) {
  const [isScrolledDown, setIsScrolledDown] = useState(false);

  useEffect(() => {
    const top = topRef.current;
    if (!top) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const latest = entries.at(-1);
        if (latest) setIsScrolledDown(!latest.isIntersecting);
      },
      { root: scrollerRef.current },
    );
    observer.observe(top);
    return () => observer.disconnect();
  }, [topRef, scrollerRef]);

  return isScrolledDown;
}
