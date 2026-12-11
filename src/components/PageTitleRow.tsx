import type { ReactNode } from 'react';

import { zhTW } from '@/locales/zh-TW';

import { BackIcon } from './icons/BackIcon';

type PageTitleRowProps = {
  title: ReactNode;
  onBack: () => void;
  // 標題列右側的按鈕（例如分享）
  action?: ReactNode;
  className?: string;
  titleClassName?: string;
  // 電腦版有上方導覽列，列表頁不顯示返回箭頭
  hideBackOnDesktop?: boolean;
};

// 自己畫頁首的頁面共用的大標題列，位置與圖示以運動紀錄列表為準：
// 高 64、返回箭頭在左。外層需提供左右 24 px 與最大寬度 960 px
// 電腦版不顯示返回箭頭的頁面，標題移到頁首左上的頭像右側：24 ＋ 返回 44 ＋ 12 ＋ 頭像 44 ＋ 12 = 136 px。
// 外層置中的欄位要是 relative，這裡扣掉它離畫面左邊的距離
const BESIDE_AVATAR =
  'lg:absolute lg:top-0 lg:left-[calc(8.5rem-max(0px,50vw-30rem))] lg:leading-[4.5rem] lg:whitespace-nowrap';
export function PageTitleRow({
  title,
  onBack,
  action,
  className = '',
  titleClassName = '',
  hideBackOnDesktop = false,
}: PageTitleRowProps) {
  return (
    <div className={`flex h-16 items-center gap-1 ${className}`}>
      <button
        type="button"
        aria-label={zhTW.nav.back}
        onClick={onBack}
        className={`focus-ring press-bounce -ml-3 inline-flex size-11 cursor-pointer items-center justify-center rounded-full print:hidden ${hideBackOnDesktop ? 'lg:hidden' : ''}`}
      >
        <BackIcon className="size-7" />
      </button>
      <h1
        className={`min-w-0 flex-1 truncate text-title ${hideBackOnDesktop ? BESIDE_AVATAR : ''} ${titleClassName}`}
      >
        {title}
      </h1>
      {action}
    </div>
  );
}
