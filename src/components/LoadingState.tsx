import { useEffect, useState, type ReactNode } from 'react';

import { zhTW } from '@/locales/zh-TW';

import { RunningMascot } from './RunningMascot';

type LoadingStateProps = {
  // 與實際內容同形狀的骨架；沒給時顯示跑步的吉祥物
  children?: ReactNode;
  // 真的在載入時角色和點才會動；展示用、沒有在載入時傳 false 停住
  isLoading?: boolean;
  // 整頁載入版面的高度，放在其他內容中間時可以改小
  heightClass?: string;
};

const DELAY_MS = 300;

// 載入超過 300 ms 才顯示骨架或載入中（NFR-COM-08）
export function LoadingState({
  children,
  isLoading = true,
  heightClass = 'min-h-[70dvh]',
}: LoadingStateProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  // 清單和詳情頁給了同形狀的骨架；沒給的是整頁載入，顯示跑步的吉祥物
  if (children) {
    return (
      <output className="flex w-full flex-col gap-4">
        {isVisible && (
          <>
            <span className="sr-only">{zhTW.state.loading}</span>
            {children}
          </>
        )}
      </output>
    );
  }

  return (
    <output
      // 整頁載入時藏起頁首的頭像、通知與選單（index.css）；一開始就藏，按鈕才不會閃一下
      data-page-loading
      className={`flex ${heightClass} w-full flex-col items-center justify-center gap-4`}
    >
      {isVisible && (
        <>
          <RunningMascot className="w-40" isMoving={isLoading} />
          <p className="text-title font-bold text-primary">
            {zhTW.state.loading}
            <span aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className={`inline-block ${isLoading ? 'loading-dot' : ''}`}
                  style={{ animationDelay: `${i * 150}ms` }}
                >
                  .
                </span>
              ))}
            </span>
          </p>
        </>
      )}
    </output>
  );
}
