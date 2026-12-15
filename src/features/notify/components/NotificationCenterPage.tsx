import { PageFrame } from '@/components/PageFrame';
import { use, useCallback, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';

import { Button } from '@/components/Button';
import { ErrorState } from '@/components/ErrorState';
import { SettingsIcon } from '@/components/icons/SettingsIcon';
import { LoadingState } from '@/components/LoadingState';
import { NotificationSettingsContext } from '@/components/settingsActions';
import { Toast } from '@/components/Toast';
import { zhTW } from '@/locales/zh-TW';
import type { Notification } from '@/types/api/notifications';

import { useNotifications } from '../hooks/useNotifications';
import { MarkAllReadButton } from './MarkAllReadButton';
import { NotificationList } from './NotificationList';

const text = zhTW.notify;

export function NotificationCenterPage() {
  const navigate = useNavigate();
  // 版面有給時由版面決定開視窗或進設定頁
  const openSettings = use(NotificationSettingsContext);
  const { list, markRead, markAllRead } = useNotifications();
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' }>();
  const dismiss = useCallback(() => setToast(undefined), []);

  const notifications = list.data?.pages.flatMap((page) => page.items) ?? [];
  const unreadCount = list.data?.pages[0]?.unreadCount ?? 0;

  function open(notification: Notification) {
    if (notification.readAt === null) markRead.mutate(notification.id);
    if (notification.link) void navigate(notification.link);
  }

  const toolbar = (
    <>
      <MarkAllReadButton
        disabled={unreadCount === 0 || markAllRead.isPending}
        onClick={() =>
          markAllRead.mutate(undefined, {
            onSuccess: () => setToast({ message: text.allReadDone, tone: 'success' }),
            onError: () => setToast({ message: text.actionFailed, tone: 'error' }),
          })
        }
      />
      <Link
        to="/notifications/settings"
        aria-label={text.settings}
        onClick={(event) => {
          if (!openSettings) return;
          event.preventDefault();
          openSettings();
        }}
        className="focus-ring press-bounce inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-surface shadow-chip hover:shadow-hover"
      >
        <SettingsIcon />
      </Link>
    </>
  );

  const frame = (children: ReactNode) => (
    <PageFrame title={zhTW.nav.notifications} backTo="/" toolbar={toolbar}>
      {children}
    </PageFrame>
  );

  if (list.isPending) return frame(<LoadingState />);
  if (!list.data) {
    return frame(
      <ErrorState
        title={text.errorTitle}
        description={zhTW.state.errorDescription}
        onRetry={() => void list.refetch()}
      />,
    );
  }

  return frame(
    <div className="flex flex-col gap-4">
      <p className="text-right text-body text-muted">
        {unreadCount > 0 ? text.unreadCount(unreadCount) : text.noUnread}
      </p>

      {notifications.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
          <h2 className="text-title">{text.emptyTitle}</h2>
          <p className="text-body text-muted">{text.emptyDescription}</p>
        </div>
      ) : (
        <NotificationList notifications={notifications} onOpen={open} />
      )}
      {list.hasNextPage && (
        <Button
          variant="white"
          size="l"
          disabled={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
          className="self-center"
        >
          {text.loadMore}
        </Button>
      )}
      <Toast message={toast?.message} tone={toast?.tone} onDismiss={dismiss} />
    </div>,
  );
}
