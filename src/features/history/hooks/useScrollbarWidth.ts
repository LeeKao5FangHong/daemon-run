import { useLayoutEffect, useState, type RefObject } from 'react';

// 捲動區的捲軸寬度（沒有捲軸或是浮動捲軸時為 0）。
// 頁首在捲動區之外，要留同寬的空白，內容區才會跟捲動區裡的一樣寬
export function useScrollbarWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const measure = () => setWidth(element.offsetWidth - element.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    // 內容變長變短時捲軸會出現或消失
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, [ref]);

  return width;
}
