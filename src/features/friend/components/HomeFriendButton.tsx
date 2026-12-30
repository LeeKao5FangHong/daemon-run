import { Link } from 'react-router';

import { ChevronRightIcon } from '@/components/icons/ChevronRightIcon';
import { UserIcon } from '@/components/icons/UserIcon';
import { BadgeNewMark } from '@/features/badge';
import { zhTW } from '@/locales/zh-TW';

import { useFriendRequests } from '../hooks/useFriends';

// 有人邀請你、還沒同意或婉拒時，首頁的好友按鈕右上角顯示紅色「!」（和「我的角色」「徽章」同一個提示）；
// 處理完所有好友申請才會消失，不會因為進過好友頁就不見
function useHasFriendRequests() {
  const { data } = useFriendRequests();
  return data !== undefined && data.length > 0;
}

// 紅色「!」圓形提示，放在有 relative 的元素裡；大小與位置比照首頁的徽章按鈕
function FriendRequestAlert({ position = 'top-4 right-4' }: { position?: string }) {
  return (
    <>
      <span aria-hidden="true" className={`pointer-events-none absolute ${position} z-10 size-0`}>
        <BadgeNewMark variant="alert" className="size-8" style={{ animationDelay: '0s' }} />
      </span>
      <span className="sr-only">{zhTW.friend.requests.hasRequests}</span>
    </>
  );
}

// 電腦版首頁的大按鈕「好友」：和「我的角色」並排，各占一半（樣式與角色、商店按鈕一致）
export function HomeFriendButton({ className = '' }: { className?: string }) {
  const hasRequests = useHasFriendRequests();
  return (
    <Link
      to="/friends"
      data-sfx="button"
      className={`focus-ring press-bounce relative flex min-h-18 min-w-0 items-center gap-2 rounded-3xl border-2 border-primary bg-surface px-4 py-3 text-left text-ink shadow-card night:text-white ${className}`}
    >
      {/* 線條粗細和「我的角色」「商店」一致（畫面上約 2.7px）：這個圖示的畫布是 22，縮到 size-8 會偏粗，所以調細 */}
      <UserIcon className="size-8 shrink-0 **:[stroke-width:1.83]" />
      <span className="flex-1 truncate text-title font-bold">{zhTW.menu.friends}</span>
      <ChevronRightIcon className="size-6 shrink-0" />
      {hasRequests && <FriendRequestAlert />}
    </Link>
  );
}

// 手機版首頁捷徑格裡的「好友」：和其他捷徑同樣的方塊，樣式由首頁給
export function HomeFriendTile({ className }: { className: string }) {
  const hasRequests = useHasFriendRequests();
  return (
    <Link to="/friends" data-sfx="button" className={className}>
      <span className="mx-auto mb-1 flex size-12 items-center justify-center">
        {/* 線條和其他捷徑一致（畫面上約 2.7px）：這個圖示的畫布是 22，size-12 會偏粗，所以調細 */}
        <UserIcon className="size-12 **:[stroke-width:1.22]" />
      </span>
      {zhTW.menu.friends}
      {hasRequests && <FriendRequestAlert />}
    </Link>
  );
}
