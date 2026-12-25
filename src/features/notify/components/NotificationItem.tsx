import { Card } from '@/components/Card';
import { zhTW } from '@/locales/zh-TW';
import type { Notification } from '@/types/api/notifications';

import { formatNotificationTime } from '../notificationTime';
import { NotificationLeadIcon } from './NotificationLeadIcon';

type NotificationItemProps = {
  notification: Notification;
  onOpen: (notification: Notification) => void;
};

// 好友通知內文開頭是好友名稱：名稱粗體，和後面的句子之間留一個空格（舊的好友提醒沒有空格，這裡補上）
const FRIEND_SENTENCES: Partial<Record<Notification['type'], string>> = {
  friend_nudge: '提醒你去運動！',
  friend_request: '想加你為好友',
};

function NotificationBody({ notification }: { notification: Notification }) {
  const { type, body } = notification;
  const sentence = FRIEND_SENTENCES[type];
  if (sentence && body.endsWith(sentence)) {
    const name = body.slice(0, -sentence.length).trimEnd();
    if (name) {
      return (
        <>
          <b className="font-bold">{name}</b> {sentence}
        </>
      );
    }
  }
  return body;
}

export function NotificationItem({ notification, onOpen }: NotificationItemProps) {
  const isUnread = notification.readAt === null;

  return (
    <Card onClick={() => onOpen(notification)} className="h-full max-w-none *:h-full">
      <span className="flex items-center gap-3">
        <NotificationLeadIcon notification={notification} />
        <span className="flex min-w-0 flex-1 flex-col">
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
          <span className="text-small text-muted">
            <NotificationBody notification={notification} />
          </span>
        </span>
      </span>
    </Card>
  );
}
