import type { ReactNode } from 'react';

import { HeaderScenery } from '@/components/HeaderScenery';
import { PageTitleRow } from '@/components/PageTitleRow';
import { useGoBack } from '@/hooks/useGoBack';

type SceneryPageFrameProps = {
  title: string;
  // 沒有上一頁可回時去哪裡
  backFallback?: string;
  // 電腦版是否也鋪滿天空與山景（預設只有手機版，電腦版米白底）
  isSceneryOnDesktop?: boolean;
  // 版面同運動紀錄詳情：內容放在米白圓角卡片、寬度隨螢幕，手機版頁首右邊讓給通知與選單
  isCard?: boolean;
  children: ReactNode;
};

// 設定、偏好設定、通知設定頁共用的版面：頁首沿用新增紀錄頁的天空與標題列。沒有設計稿，暫定
export function SceneryPageFrame({
  title,
  backFallback = '/',
  isSceneryOnDesktop = false,
  isCard = false,
  children,
}: SceneryPageFrameProps) {
  const goBack = useGoBack(backFallback);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        aria-hidden="true"
        className={`absolute inset-0 overflow-hidden bg-sky-morning ${isSceneryOnDesktop ? '' : 'lg:hidden'}`}
      >
        <HeaderScenery />
      </div>
      <header className="relative z-10 mx-auto w-full max-w-240 shrink-0 px-6">
        <PageTitleRow
          title={title}
          onBack={goBack}
          hideBackOnDesktop
          className={isCard ? 'max-lg:h-18 max-lg:pr-26' : ''}
        />
      </header>
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div
          className={`mx-auto w-full px-3.5 pt-2 pb-16 md:px-6 ${isCard ? 'max-w-240' : 'max-w-100'}`}
        >
          {isCard ? <div className="rounded-card bg-cream px-3 py-5">{children}</div> : children}
        </div>
      </div>
    </div>
  );
}
