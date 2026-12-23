import { useQuery } from '@tanstack/react-query';
import { useId, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';

import { ErrorState } from '@/components/ErrorState';
import { ApiError } from '@/lib/apiError';
import { zhTW } from '@/locales/zh-TW';

import { notifyApi } from '../api';
import { notifyKeys } from '../queryKeys';

const text = zhTW.notify.unsubscribe;

const LINK_CLASS =
  'focus-ring press-bounce inline-flex h-15 w-full items-center justify-center rounded-button border-2 border-primary text-button-xl text-primary hover:shadow-hover';

// 免登入頁面的版面：背景由路由的 AuthBackground 提供，與登入頁相同不放頁首、鈴鐺與選單。
// 三種狀態共用同一個版面，播報區一直在畫面上，只換文字，螢幕閱讀器才會念出狀態變化（NFR-COM-06）
function UnsubscribeLayout({
  title,
  subtitle,
  announcement,
  children,
}: {
  title: string;
  subtitle: string;
  /** 給螢幕閱讀器的狀態文字 */
  announcement: string;
  children?: ReactNode;
}) {
  const titleId = useId();
  return (
    <main className="flex min-h-dvh flex-col items-center px-9 pt-[clamp(2rem,15dvh,9rem)] pb-12 text-primary">
      <section
        aria-labelledby={titleId}
        className="flex w-full max-w-80 flex-col items-center gap-6"
      >
        <hgroup className="flex flex-col items-center gap-2 text-center">
          <h1 id={titleId} className="text-title font-bold">
            {title}
          </h1>
          <p>{subtitle}</p>
        </hgroup>
        {children}
      </section>
      <output aria-live="polite" className="sr-only">
        {announcement}
      </output>
    </main>
  );
}

// 每週摘要信的一鍵退訂（/unsubscribe?token=…，FR-NOTI-06、NFR-NOTI-04、AC-NOTI-06）。
// 免登入：頁首不放鈴鐺與選單；設計稿 27-05c 處理中、27-05a 已退訂、27-05b 連結失效
export function UnsubscribeResultPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';

  // 連結只能用一次：用 query 讓 Strict Mode 重新掛載時共用同一次請求，不重試也不重新取得
  const { data, error, refetch } = useQuery({
    queryKey: notifyKeys.unsubscribe(token),
    queryFn: () => notifyApi.unsubscribe(token),
    enabled: token !== '',
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const isLinkInvalid =
    token === '' || (error instanceof ApiError && error.code === 'unsubscribe_link_invalid');

  const links = (
    <div className="flex w-full flex-col gap-3">
      <Link to="/notifications/settings" className={`${LINK_CLASS} bg-lime`}>
        {text.goToSettings}
      </Link>
      <Link to="/" className={`${LINK_CLASS} bg-surface`}>
        {text.goHome}
      </Link>
    </div>
  );

  if (isLinkInvalid) {
    return (
      <UnsubscribeLayout
        title={text.invalidTitle}
        subtitle={text.invalidDescription}
        announcement={text.invalidTitle}
      >
        {links}
      </UnsubscribeLayout>
    );
  }

  if (error) return <ErrorState onRetry={() => void refetch()} />;

  if (!data) {
    return (
      <UnsubscribeLayout
        title={text.processingTitle}
        subtitle={text.processingDescription}
        announcement={text.processingDescription}
      />
    );
  }

  return (
    <UnsubscribeLayout
      title={text.doneTitle}
      subtitle={text.doneDescription(data.email)}
      announcement={text.doneTitle}
    >
      {links}
    </UnsubscribeLayout>
  );
}
