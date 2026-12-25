import { Mascot } from '@/components/Mascot';
import { useMascotLookOf } from '@/features/character';
import type { FriendLook } from '@/types/api/friends';

type FriendAvatarProps = {
  look: FriendLook;
  className?: string;
};

// 吉祥物頭像：依對方目前的造型畫出頭部，當作大頭貼；不提供圖片上傳（FR-FRND-08）
export function FriendAvatar({ look, className = 'size-12' }: FriendAvatarProps) {
  const mascotLook = useMascotLookOf(look);
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-primary bg-surface ${className}`}
    >
      <Mascot pose="avatar" look={mascotLook} className="size-full object-contain" />
    </span>
  );
}
