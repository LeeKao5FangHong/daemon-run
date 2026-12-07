import { useEffect, useState, type ReactNode } from 'react';

import { zhTW } from '@/locales/zh-TW';

import { Skeleton } from './Skeleton';

type LoadingStateProps = {
  // 與實際內容同形狀的骨架；沒給時顯示三張卡片
  children?: ReactNode;
};

const DELAY_MS = 300;

// 載入超過 300 ms 才顯示骨架（NFR-COM-08）
export function LoadingState({ children }: LoadingStateProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <output className="flex w-full flex-col gap-4">
      {isVisible && (
        <>
          <span className="sr-only">{zhTW.state.loading}</span>
          {children ?? (
            <>
              <Skeleton className="h-23 rounded-card" />
              <Skeleton className="h-23 rounded-card" />
              <Skeleton className="h-23 rounded-card" />
            </>
          )}
        </>
      )}
    </output>
  );
}
