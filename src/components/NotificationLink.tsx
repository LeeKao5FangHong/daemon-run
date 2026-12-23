import { Link } from 'react-router';

import { zhTW } from '@/locales/zh-TW';

import { BellIcon } from './icons/BellIcon';

type NotificationLinkProps = {
  to: string;
  unreadCount: number;
  // 有給就開視窗，不換頁
  onOpen?: () => void;
};

// 未讀數 0 不顯示，超過 99 顯示 99+（FR-NOTI-01）
export function NotificationLink({ to, unreadCount, onOpen }: NotificationLinkProps) {
  return (
    <Link
      to={to}
      // 外觀是按鈕，點了播按鈕音效（見 SoundHost）
      data-sfx="button"
      aria-haspopup={onOpen ? 'dialog' : undefined}
      onClick={(event) => {
        if (!onOpen) return;
        event.preventDefault();
        onOpen();
      }}
      aria-label={unreadCount > 0 ? zhTW.nav.unread(unreadCount) : zhTW.nav.notifications}
      className="focus-ring press-bounce relative inline-flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-surface text-primary hover:shadow-hover"
    >
      <BellIcon className={`size-6 ${unreadCount > 0 ? 'fill-yellow' : ''}`} />
      {unreadCount > 0 && (
        <span
          aria-hidden="true"
          className="absolute -top-1.5 -right-1.5 min-w-5 rounded-full border-2 border-primary bg-pink px-1 text-center text-micro font-bold"
        >
          {unreadCount > 99 ? '99+' : unreadCount}
        </span>
      )}
    </Link>
  );
}
