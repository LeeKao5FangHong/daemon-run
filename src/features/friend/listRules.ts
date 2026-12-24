import type { Friend, LastSeenBucket } from '@/types/api/friends';

// 好友列表的搜尋與排序（暫定：規格 FR-FRND-07 補上搜尋、排序、最愛）

export type FriendSort = 'added' | 'lastSeen' | 'name';

/** 名稱或備註包含關鍵字（不分大小寫、忽略前後空白）；沒有關鍵字就全部 */
export function filterFriends(friends: readonly Friend[], query: string): Friend[] {
  const keyword = query.trim().toLowerCase();
  if (keyword === '') return [...friends];
  return friends.filter(
    (friend) =>
      friend.name.toLowerCase().includes(keyword) ||
      (friend.remark ?? '').toLowerCase().includes(keyword),
  );
}

// 越靠前越近；對方沒公開上線狀態的排最後
const SEEN_RANK: Record<LastSeenBucket, number> = {
  today: 0,
  within3days: 1,
  longAgo: 2,
  never: 3,
};
const rankOf = (friend: Friend) => (friend.lastSeen ? SEEN_RANK[friend.lastSeen] : 4);

const nameOf = (friend: Friend) => friend.remark ?? friend.name;

/** 最愛一律排在最上面；同組內依所選方式排，其餘維持原本（加入）順序 */
export function sortFriends(friends: readonly Friend[], sort: FriendSort): Friend[] {
  const indexed = friends.map((friend, index) => ({ friend, index }));
  indexed.sort((a, b) => {
    if (a.friend.isFavorite !== b.friend.isFavorite) return a.friend.isFavorite ? -1 : 1;
    if (sort === 'lastSeen') {
      const diff = rankOf(a.friend) - rankOf(b.friend);
      if (diff !== 0) return diff;
    }
    if (sort === 'name') {
      const diff = nameOf(a.friend).localeCompare(nameOf(b.friend), 'zh-Hant');
      if (diff !== 0) return diff;
    }
    return a.index - b.index;
  });
  return indexed.map((item) => item.friend);
}
