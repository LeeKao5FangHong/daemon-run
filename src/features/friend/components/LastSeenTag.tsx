import { zhTW } from '@/locales/zh-TW';
import type { LastSeenBucket } from '@/types/api/friends';

// 上線區間的小標籤（樣式同「已編輯」）：今天上線的用淺藍底、深藍字，其餘是灰底
export function LastSeenTag({
  bucket,
  className = '',
}: {
  bucket: LastSeenBucket | undefined;
  className?: string;
}) {
  const isToday = bucket === 'today';
  return (
    <span
      className={`rounded-full px-2 ${isToday ? 'bg-sky text-ink' : 'bg-line text-muted'} ${className}`}
    >
      {bucket ? zhTW.friend.lastSeen[bucket] : zhTW.friend.list.lastSeenHidden}
    </span>
  );
}
