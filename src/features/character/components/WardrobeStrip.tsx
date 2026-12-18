import type { ReactNode } from 'react';

// 衣櫃的卡片列：高度固定。一律兩行；卡片更多時往右滑
export function WardrobeStrip({ children }: { children: ReactNode }) {
  return (
    <ul className="grid auto-cols-[7rem] auto-rows-[8.5rem] grid-flow-col grid-rows-2 gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain p-1 pb-1 h-[18.5rem]">
      {children}
    </ul>
  );
}
