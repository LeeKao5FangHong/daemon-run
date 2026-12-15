import { Card } from '@/components/Card';
import { zhTW } from '@/locales/zh-TW';
import type { Notification } from '@/types/api/notifications';

import { formatNotificationTime } from '../notificationTime';

type NotificationItemProps = {
  notification: Notification;
  onOpen: (notification: Notification) => void;
};

export function NotificationItem({ notification, onOpen }: NotificationItemProps) {
  const isUnread = notification.readAt === null;

  return (
    <Card onClick={() => onOpen(notification)} className="h-full max-w-none *:h-full">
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
    </Card>
  );
}
