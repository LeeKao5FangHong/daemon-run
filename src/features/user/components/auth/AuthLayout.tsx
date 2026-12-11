import { useId, type ReactNode } from 'react';

import { BackIcon } from '@/components/icons/BackIcon';
import { zhTW } from '@/locales/zh-TW';

type AuthLayoutProps = {
  title: string;
  // 標題下方的說明，例如註冊頁的「開啟你的運動之旅」
  subtitle?: string;
  // 副標題和標題同字級（設計稿 04_Register 的「開啟你的運動之旅」）
  isSubtitleLarge?: boolean;
  // 有值時左上角顯示返回圖示（設計稿忘記密碼流程）
  onBack?: () => void;
  // 標題下方的吉祥物等插圖（設計稿 05、31）
  illustration?: ReactNode;
  children: ReactNode;
};

// 登入、註冊、忘記密碼共用的版型（設計稿 03–05、24–31）：沒有卡片，標題在上方，欄位直接放在背景上。
// 背景由路由的 AuthBackground 提供；未登入的頁面不顯示 AppShell 頁首
export function AuthLayout({
  title,
  subtitle,
  isSubtitleLarge = false,
  onBack,
  illustration,
  children,
}: AuthLayoutProps) {
  const titleId = useId();

  return (
    <main className="relative flex min-h-dvh flex-col items-center px-9 pt-36 pb-12 text-primary">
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
        className="flex w-full max-w-80 flex-col items-center gap-6"
      >
        <hgroup className="mb-12 flex flex-col items-center gap-3 text-center tracking-[0.1em]">
          <h1 id={titleId} className="text-title whitespace-pre-line">
            {title}
          </h1>
          {subtitle && (
            <p className={`whitespace-pre-line ${isSubtitleLarge ? 'text-title' : 'text-body'}`}>
              {subtitle}
            </p>
          )}
        </hgroup>
        {illustration}
        {children}
      </section>
    </main>
  );
}
