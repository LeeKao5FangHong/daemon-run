import { useId, type ReactNode } from 'react';

import { BackIcon } from '@/components/icons/BackIcon';
import { zhTW } from '@/locales/zh-TW';

type AuthLayoutProps = {
  title: string;
  // 標題下方的說明，例如註冊頁的「開啟你的運動之旅」
  subtitle?: string;
  // 有值時左上角顯示返回圖示（設計稿忘記密碼流程）
  onBack?: () => void;
  children: ReactNode;
};

// 登入、註冊、忘記密碼共用的置中卡片版型；未登入的頁面不顯示 AppShell 頁首
export function AuthLayout({ title, subtitle, onBack, children }: AuthLayoutProps) {
  const titleId = useId();

  return (
    <main className="relative flex min-h-dvh items-center justify-center bg-cream px-4 py-8 text-primary">
      {/* 設計稿 24–28：沒有圓框的箭頭 28 px，可點範圍 48 px，位置 (12, 46) */}
      {onBack && (
        <button
          type="button"
          aria-label={zhTW.nav.back}
          onClick={onBack}
          className="focus-ring absolute top-11.5 left-3 inline-flex size-12 cursor-pointer items-center justify-center rounded-full text-primary"
        >
          <BackIcon className="size-7" />
        </button>
      )}
      <section
        aria-labelledby={titleId}
        className="flex w-full max-w-100 flex-col items-center gap-6 rounded-card border-2 border-primary bg-surface p-6 shadow-card"
      >
        <hgroup className="flex flex-col items-center gap-1 text-center">
          <h1 id={titleId} className="text-title">
            {title}
          </h1>
          {subtitle && <p className="text-body">{subtitle}</p>}
        </hgroup>
        {children}
      </section>
    </main>
  );
}
