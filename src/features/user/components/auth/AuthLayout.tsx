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
  // 手機版主要按鈕固定在畫面下方，位置和歡迎畫面的「開始」相同（註冊兩步驟）
  isButtonPinned?: boolean;
  // 手機版按鈕以上的內容整組置中（建立角色）
  isGroupCentered?: boolean;
  // 標題到最後一項整組放在畫面正中央（登入頁）
  isCentered?: boolean;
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
  isButtonPinned = false,
  isGroupCentered = false,
  isCentered = false,
  children,
}: AuthLayoutProps) {
  const titleId = useId();

  return (
    // 版面高度固定為畫面高度，間距隨高度縮放，一般手機不必捲動；畫面太矮時仍可捲動，按鈕才按得到
    <main
      className={`relative flex h-dvh flex-col items-center overflow-y-auto px-9 text-primary ${isCentered ? 'py-6' : isButtonPinned ? 'pt-[min(clamp(1.5rem,7dvh,6rem),calc(0.75rem+var(--squeeze)*0.195))] pb-[min(4rem,calc(2.5rem+var(--squeeze)*0.1))]' : 'pt-[clamp(2rem,15dvh,9rem)] pb-12'}`}
    >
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
        className={`flex w-full max-w-80 flex-col items-center ${isButtonPinned ? 'max-md:flex-1 gap-[min(clamp(0.5rem,2.5dvh,1.5rem),calc(0.5rem+var(--squeeze)*0.054))]' : 'gap-[clamp(0.5rem,2.5dvh,1.5rem)]'} ${isCentered ? 'my-auto' : ''}`}
      >
        <hgroup
          className={`flex flex-col items-center gap-[clamp(0.25rem,1.5dvh,0.75rem)] text-center tracking-[0.1em] ${isButtonPinned ? 'mb-[min(clamp(0px,2dvh,1.5rem),calc(var(--squeeze)*0.07))]' : 'mb-[clamp(0px,5dvh,3rem)]'} ${isGroupCentered ? 'max-md:mt-auto' : ''}`}
        >
          <h1 id={titleId} className="text-title whitespace-pre-line">
            {title}
          </h1>
          {subtitle && (
            <p
              className={`whitespace-pre-line ${isSubtitleLarge ? 'text-title' : 'text-body'}`}
              // 和標題同字級的副標題：畫面變矮時從 24 px 慢慢縮到 16 px
              style={
                isSubtitleLarge
                  ? { fontSize: 'min(var(--text-title), calc(1rem + var(--squeeze) * 0.0333))' }
                  : undefined
              }
            >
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
