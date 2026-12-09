import { useId, type ReactNode } from 'react';

type AuthLayoutProps = {
  title: string;
  // 標題下方的說明，例如註冊頁的「開啟你的運動之旅」
  subtitle?: string;
  children: ReactNode;
};

// 登入、註冊、忘記密碼共用的置中卡片版型；未登入的頁面不顯示 AppShell 頁首
export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  const titleId = useId();

  return (
    <main className="flex min-h-dvh items-center justify-center bg-cream px-4 py-8 text-primary">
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
