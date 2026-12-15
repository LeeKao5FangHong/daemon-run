import { useEffect, useRef } from 'react';

import { useEndBounce } from '@/hooks/useEndBounce';
import { usePullRebound } from '@/hooks/usePullRebound';
import { zhTW } from '@/locales/zh-TW';
import type { Notification } from '@/types/api/notifications';

import { NotificationItem } from './NotificationItem';

type NewNotificationListProps = {
  notifications: Notification[];
  onOpen: (notification: Notification) => void;
};

// 通知視窗裡的未讀清單：滑到底再往下拉才回彈並露出結尾提示（同運動紀錄列表）
export function NewNotificationList({ notifications, onOpen }: NewNotificationListProps) {
  const ref = useRef<HTMLDivElement>(null);
  // 捲動的是外層的視窗內容區
  const scrollerRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    scrollerRef.current = ref.current?.parentElement ?? null;
  }, []);
  const isBouncing = useEndBounce(scrollerRef, true);
  usePullRebound(ref, scrollerRef);

  return (
    <div
      ref={ref}
      className={`relative ${isBouncing ? 'animate-rebound motion-reduce:animate-none' : ''}`}
    >
      <ul className="flex flex-col gap-3">
        {notifications.map((item) => (
          <li key={item.id}>
            <NotificationItem notification={item} onOpen={onOpen} />
          </li>
        ))}
      </ul>
      {/* 提示不佔版面，只在回彈時從最後一則下方露出。文字留著只改透明度，消失時才看得到淡出 */}
      <output
        className={`pointer-events-none absolute inset-x-0 top-full mt-1 text-center text-small text-muted transition-[opacity,visibility] duration-200 motion-reduce:transition-none ${isBouncing ? 'visible opacity-100' : 'invisible opacity-0'}`}
      >
        {zhTW.notify.endOfNew}
      </output>
    </div>
  );
}
