import { zhTW } from '@/locales/zh-TW';
import type { Notification } from '@/types/api/notifications';

import { groupOf, type NotificationGroup } from '../notificationTime';
import { NotificationItem } from './NotificationItem';

type NotificationListProps = {
  notifications: Notification[];
  onOpen: (notification: Notification) => void;
};

const GROUPS: NotificationGroup[] = ['today', 'week', 'earlier'];

export function NotificationList({ notifications, onOpen }: NotificationListProps) {
  return (
    <>
      {GROUPS.map((group) => {
        const rows = notifications.filter((item) => groupOf(item.createdAt) === group);
        if (rows.length === 0) return null;
        return (
          <section key={group} className="flex flex-col gap-3">
            <h2 className="text-small font-bold text-muted">{zhTW.notify.groups[group]}</h2>
            <ul className="flex flex-col gap-3 lg:grid lg:grid-cols-2">
              {rows.map((item) => (
                <li key={item.id}>
                  <NotificationItem notification={item} onOpen={onOpen} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
