import { Link } from 'react-router';

import { ChevronRightIcon } from '@/components/icons/ChevronRightIcon';
import { useProfile } from '@/features/user';
import { zhTW } from '@/locales/zh-TW';

import { MyAvatar } from './MyAvatar';

const text = zhTW.friend.list;

// 好友列表最上面自己的卡片：自己的吉祥物頭像與暱稱；點進去看自己的詳細（好友看到的樣子）
export function MyCard() {
  const { profile } = useProfile();

  return (
    <Link
      to="/friends/me"
      aria-label={text.viewMine}
      className="focus-ring press-bounce flex items-center gap-3 rounded-card border-2 border-sky-top bg-surface px-3 py-2"
    >
      <MyAvatar className="size-12" />
      <span className="min-w-0 flex-1 truncate text-[1.125rem] leading-[1.4] font-bold">
        {profile?.nickname ?? ''}
        <span className="ml-2 text-muted">{text.me}</span>
      </span>
      <ChevronRightIcon className="size-6 shrink-0" />
    </Link>
  );
}
