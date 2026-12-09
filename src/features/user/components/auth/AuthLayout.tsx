import { useId, type ReactNode } from 'react';

type AuthLayoutProps = {
  title: string;
  children: ReactNode;
};

// 登入、註冊、忘記密碼共用的置中卡片版型；未登入的頁面不顯示 AppShell 頁首
export function AuthLayout({ title, children }: AuthLayoutProps) {
  const titleId = useId();

  return (
    <main className="flex min-h-dvh items-center justify-center bg-cream px-4 py-8 text-primary">
      <section
        aria-labelledby={titleId}
        className="flex w-full max-w-100 flex-col items-center gap-6 rounded-card border-2 border-primary bg-surface p-6 shadow-card"
      >
        <h1 id={titleId} className="text-title">
          {title}
        </h1>
        {children}
      </section>
    </main>
  );
}
