import { lazy, Suspense } from 'react';

import { Card } from '@/components/Card';
import { BadgeIcon } from '@/components/icons/BadgeIcon';
import { ComputerIcon } from '@/components/icons/ComputerIcon';
import { PhoneIcon } from '@/components/icons/PhoneIcon';
import { zhTW } from '@/locales/zh-TW';
import type { Notification } from '@/types/api/notifications';

import { formatNotificationTime } from '../notificationTime';

type NotificationItemProps = {
  notification: Notification;
  onOpen: (notification: Notification) => void;
};

// 好友頭像用到造型與角色模組，晚一點才載入，避免通知元件和好友、使用者模組互相引用
const FriendAvatar = lazy(() =>
  import('@/features/friend').then((module) => ({ default: module.FriendAvatar })),
);

// 通知左邊的圖示：好友催運動放對方的頭像；獲得徽章放徽章；新裝置登入依內文裡的裝置（iPhone・Safari、Android・Chrome 等）放手機或電腦
function leadingIcon(notification: Notification) {
  if (notification.type === 'friend_nudge' && notification.fromLook) {
    return (
      <Suspense fallback={<span className="size-10" />}>
        <FriendAvatar look={notification.fromLook} className="size-10" />
      </Suspense>
    );
  }
  if (notification.type === 'badge_earned') return <BadgeIcon className="size-10" />;
  if (notification.type === 'account_security' && notification.title === '新裝置登入') {
    return /iPhone|iPod|iPad|Android/.test(notification.body) ? (
      <PhoneIcon className="size-10" />
    ) : (
      <ComputerIcon className="size-10" />
    );
  }
  return null;
}

export function NotificationItem({ notification, onOpen }: NotificationItemProps) {
  const isUnread = notification.readAt === null;
  const icon = leadingIcon(notification);

  return (
    <Card onClick={() => onOpen(notification)} className="h-full max-w-none *:h-full">
      <span className="flex items-center gap-3">
        {icon && (
          <span aria-hidden="true" className="shrink-0">
            {icon}
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-3">
          <span className="flex items-start gap-2">
            {isUnread && (
              <>
                <span aria-hidden="true" className="mt-2 size-2.5 shrink-0 rounded-full bg-pink" />
                <span className="sr-only">{zhTW.notify.unread}</span>
              </>
            )}
            <span className={`flex-1 text-body ${isUnread ? 'font-bold' : ''}`}>
              {notification.title}
            </span>
            <span className="shrink-0 text-small text-muted">
              {formatNotificationTime(notification.createdAt)}
            </span>
          </span>
          <span className="text-small text-muted">{notification.body}</span>
        </span>
      </span>
    </Card>
  );
}
