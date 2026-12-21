import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';

import { Button } from '@/components/Button';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { PopupDialog } from '@/components/PopupDialog';
import { Toast } from '@/components/Toast';
import { zhTW } from '@/locales/zh-TW';
import type { Notification } from '@/types/api/notifications';

import { useNotifications } from '../hooks/useNotifications';
import { NewNotificationList } from './NewNotificationList';

const text = zhTW.notify;

// 按鈴鐺開的視窗：只列還沒讀的通知，舊的到通知頁看
export function NotificationPopup({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const { list, markRead, markAllRead } = useNotifications();
  const [errorMessage, setErrorMessage] = useState<string>();
  const dismissToast = useCallback(() => setErrorMessage(undefined), []);
  const unread = list.data?.pages
    .flatMap((page) => page.items)
    .filter((item) => item.readAt === null);

  function open(notification: Notification) {
    markRead.mutate(notification.id);
    if (!notification.link) return;
    onClose();
    void navigate(notification.link);
  }

  return (
    <PopupDialog
      title={zhTW.nav.notifications}
      closeLabel={text.closePopup}
      onClose={onClose}
      isFit
      closeOnBackdrop
      headerAction={
        <Button
          variant="white"
          size="pill"
          className="h-11! w-auto! px-4"
          disabled={!unread?.length || markAllRead.isPending}
          onClick={() =>
            markAllRead.mutate(undefined, {
              onError: () => setErrorMessage(text.actionFailed),
            })
          }
        >
          {text.markAllReadPopup}
        </Button>
      }
      bottomAction={
        <Button
          size="l"
          // 寬度跟著文字，左右各空 16 px
          className="w-auto! px-4"
          onClick={() => {
            onClose();
            void navigate('/notifications');
          }}
        >
          {text.viewHistory}
        </Button>
      }
    >
      {list.isError ? (
        <ErrorState title={text.errorTitle} onRetry={() => void list.refetch()} />
      ) : unread === undefined ? (
        <LoadingState heightClass="min-h-60" />
      ) : unread.length === 0 ? (
        <p className="py-8 text-center text-body text-muted">{text.endOfNew}</p>
      ) : (
        <NewNotificationList notifications={unread} onOpen={open} />
      )}
      <Toast message={errorMessage} tone="error" onDismiss={dismissToast} />
    </PopupDialog>
  );
}
