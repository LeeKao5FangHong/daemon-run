import { Link } from 'react-router';

import { ChevronRightIcon } from '@/components/icons/ChevronRightIcon';
import { UserIcon } from '@/components/icons/UserIcon';
import { zhTW } from '@/locales/zh-TW';

// 電腦版首頁的大按鈕「好友」：和「我的角色」並排，各占一半（樣式與角色、商店按鈕一致）
export function HomeFriendButton({ className = '' }: { className?: string }) {
  return (
    <Link
      to="/friends"
      data-sfx="button"
      className={`focus-ring press-bounce flex min-h-18 min-w-0 items-center gap-2 rounded-3xl border-2 border-primary bg-surface px-4 py-3 text-left text-ink shadow-card night:text-white ${className}`}
    >
      <UserIcon className="size-8 shrink-0" />
      <span className="flex-1 truncate text-title font-bold">{zhTW.menu.friends}</span>
      <ChevronRightIcon className="size-6 shrink-0" />
    </Link>
  );
}
