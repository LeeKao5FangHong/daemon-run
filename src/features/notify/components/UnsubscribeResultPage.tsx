import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { Button } from '@/components/Button';
import { ErrorState } from '@/components/ErrorState';
import { AlertIcon } from '@/components/icons/AlertIcon';
import { CheckIcon } from '@/components/icons/CheckIcon';
import { useAuth } from '@/features/user/hooks/useAuth';
import { ApiError } from '@/lib/apiError';
import { zhTW } from '@/locales/zh-TW';

import { notifyApi } from '../api';
import { notifyKeys } from '../queryKeys';

const text = zhTW.notify.unsubscribe;
const SETTINGS_PATH = '/notifications/settings';

type ResultLayoutProps = {
  icon?: ReactNode;
  title: string;
  description: string;
  // 處理中的說明用次要文字色（設計稿 27-05c）
  isDescriptionMuted?: boolean;
  children?: ReactNode;
};

// 退訂結果頁的版型（27-05a／b／c、D05a／b／c）：上方品牌列，奶油色底，內容置中、最寬 400 px
function ResultLayout({
  icon,
  title,
  description,
  isDescriptionMuted = false,
  children,
}: ResultLayoutProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-cream text-primary">
      <header className="flex h-18 shrink-0 items-center border-b border-line bg-surface px-6 md:px-10">
        <p className="text-[1.375rem] font-black">{zhTW.app.brandName}</p>
      </header>
      <main className="flex flex-1 flex-col items-center px-8 pt-[clamp(3rem,12dvh,6.5rem)] pb-12">
        <section className="flex w-full max-w-100 flex-col items-center text-center">
          {icon}
          <h1 className="mt-6 text-[1.375rem] leading-8 font-bold">{title}</h1>
          <p
            className={`mt-2.5 text-body whitespace-pre-line ${isDescriptionMuted ? 'text-muted' : ''}`}
          >
            {description}
          </p>
          {children && (
            <div className="mt-9 flex w-full flex-col items-center gap-3.5">{children}</div>
          )}
        </section>
      </main>
    </div>
  );
}

// 深色模式的紅色改淺（與紀錄列表的錯誤文字相同），在深紅底上才看得清楚
function StatusCircle({ tone }: { tone: 'success' | 'error' }) {
  return (
    <span
      aria-hidden
      className={`inline-flex size-24 items-center justify-center rounded-full ${tone === 'success' ? 'bg-lime text-primary' : 'bg-error-soft text-error night:text-[#ffb4b4]'}`}
    >
      {tone === 'success' ? <CheckIcon className="size-12" /> : <AlertIcon className="size-12" />}
    </span>
  );
}

// 每週摘要信的一鍵退訂（/unsubscribe?token=…，FR-NOTI-06、NFR-NOTI-04、AC-NOTI-06）。免登入，
// 開啟頁面就送出退訂；連結只能用一次，所以不重試也不重新取得
export function UnsubscribeResultPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const navigate = useNavigate();
  const { status } = useAuth();

  const { data, error, isPending, refetch } = useQuery({
    queryKey: notifyKeys.unsubscribe(token),
    queryFn: () => notifyApi.unsubscribe(token),
    enabled: token !== '',
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const isLinkInvalid =
    token === '' || (error instanceof ApiError && error.code === 'unsubscribe_link_invalid');

  if (isLinkInvalid) {
    return (
      <ResultLayout
        icon={<StatusCircle tone="error" />}
        title={text.invalidTitle}
        description={text.invalidDescription}
      >
        <Button onClick={() => void navigate(SETTINGS_PATH)}>
          {status === 'signedIn' ? text.goToSettings : text.signInToSettings}
        </Button>
        <Button variant="white" onClick={() => void navigate('/')}>
          {text.goHome}
        </Button>
      </ResultLayout>
    );
  }

  if (error) return <ErrorState onRetry={() => void refetch()} />;

  if (isPending) {
    return (
      <ResultLayout
        icon={
          <span
            aria-hidden
            className="mt-19 inline-block size-16 animate-spin rounded-full border-4 border-line border-t-primary motion-reduce:animate-none"
          />
        }
        title={text.processingTitle}
        description={text.processingDescription}
        isDescriptionMuted
      />
    );
  }

  return (
    <ResultLayout
      icon={<StatusCircle tone="success" />}
      title={text.doneTitle}
      description={text.doneDescription(data.maskedEmail)}
    >
      <Button onClick={() => void navigate(SETTINGS_PATH)}>{text.goToSettings}</Button>
      <Button variant="white" onClick={() => void navigate('/')}>
        {text.goHome}
      </Button>
      {status !== 'signedIn' && <p className="text-caption text-muted">{text.signInNote}</p>}
    </ResultLayout>
  );
}
