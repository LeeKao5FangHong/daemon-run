import type { ReactNode } from 'react';

import { HeaderScenery } from '@/components/HeaderScenery';
import { PageTitleRow } from '@/components/PageTitleRow';
import { useGoBack } from '@/hooks/useGoBack';

type UserPageFrameProps = {
  title: string;
  // 沒有上一頁可回時（例如直接開網址）返回的目的地
  backTo?: string;
  children: ReactNode;
};

// 個人資料、偏好設定頁共用的版面：頁首沿用新增紀錄頁的天空與標題列。沒有設計稿，暫定
export function UserPageFrame({ title, backTo = '/', children }: UserPageFrameProps) {
  const goBack = useGoBack(backTo);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-sky-morning lg:hidden">
        <HeaderScenery />
      </div>
      <header className="relative mx-auto w-full max-w-240 shrink-0 px-6">
        <PageTitleRow title={title} onBack={goBack} />
      </header>
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-100 px-3.5 pt-2 pb-16 md:px-6">{children}</div>
      </div>
    </div>
  );
}
