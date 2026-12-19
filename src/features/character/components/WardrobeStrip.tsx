import { use, type ReactNode } from 'react';

import { DialogFrameContext } from '@/components/dialogFrame';

// 畫面矮到第二列卡片露不完整時只排一列。門檻是「兩列剛好完整露出」的畫面高度：
// 電腦版視窗 784px、整頁（手機、平板）779px；上方場景或卡片高度改了要一起調整
const ONE_ROW_IN_DIALOG =
  '[@media(max-height:783px)]:h-[9.25rem] [@media(max-height:783px)]:grid-rows-1';
const ONE_ROW_IN_PAGE =
  '[@media(max-height:778px)]:h-[9.25rem] [@media(max-height:778px)]:grid-rows-1';

// 衣櫃的卡片列：高度固定。兩列（矮畫面一列）；卡片更多時往右滑
export function WardrobeStrip({ children }: { children: ReactNode }) {
  const isInDialog = use(DialogFrameContext) !== null;
  return (
    <ul
      className={`grid h-[18.5rem] auto-cols-[7rem] auto-rows-[8.5rem] grid-flow-col grid-rows-2 gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain p-1 ${isInDialog ? ONE_ROW_IN_DIALOG : ONE_ROW_IN_PAGE}`}
    >
      {children}
    </ul>
  );
}
