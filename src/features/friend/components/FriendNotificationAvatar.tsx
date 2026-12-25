import type { FriendLook } from '@/types/api/friends';

import { useFriends } from '../hooks/useFriends';
import { FriendAvatar } from './FriendAvatar';

type FriendNotificationAvatarProps = {
  friendId?: string | undefined;
  // 通知建立當下的造型；對方不在好友清單（例如還在申請中）時用它
  look: FriendLook;
  // 沒有好友 id 的舊通知：內文以好友的名稱或備註開頭（「小明提醒你去運動！」）
  body?: string;
  className?: string;
};

// 通知左側的好友頭像：優先用好友清單裡目前的造型，和清單上看到的一致
export function FriendNotificationAvatar({
  friendId,
  look,
  body,
  className,
}: FriendNotificationAvatarProps) {
  const { data: friends } = useFriends();
  const named = (friend: { name: string; remark: string | null }) =>
    [friend.remark, friend.name].filter((label): label is string => !!label);
  // 名稱重疊時取最長的相符者（「小明」與「小明明」）
  const byBody =
    body === undefined
      ? undefined
      : friends
          ?.flatMap((friend) => named(friend).map((label) => ({ friend, label })))
          .filter(({ label }) => body.startsWith(label))
          .sort((a, b) => b.label.length - a.label.length)[0]?.friend;
  const current = (friendId ? friends?.find((friend) => friend.id === friendId) : byBody)?.look;
  return <FriendAvatar look={current ?? look} className={className} />;
}
