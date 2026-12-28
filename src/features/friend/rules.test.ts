import { describe, expect, it } from 'vitest';

import { countActiveDays, lastSeenBucket, moveItem, toFriend, type FriendSource } from './rules';

const TZ = 'Asia/Taipei';
const NOW = Date.parse('2026-12-23T12:00:00+08:00');
const at = (iso: string) => Date.parse(`${iso}+08:00`);

describe('lastSeenBucket（FR-FRND-09，只顯示區間）', () => {
  it.each([
    ['今天凌晨', at('2026-12-23T00:10:00'), 'today'],
    ['昨天深夜', at('2026-12-22T23:50:00'), 'within3days'],
    ['3 天前', at('2026-12-20T08:00:00'), 'within3days'],
    ['4 天前', at('2026-12-19T08:00:00'), 'longAgo'],
    ['從未上線', null, 'never'],
  ])('AC-FRND-12 %s', (_, lastSeenAt, expected) => {
    expect(lastSeenBucket(lastSeenAt, NOW, TZ)).toBe(expected);
  });
});

describe('countActiveDays（FR-FRND-10）', () => {
  const day = (localDate: string, type: 'walk' | 'run' | 'ride', extra = {}) => ({
    localDate,
    type,
    isHidden: false,
    isDeleted: false,
    ...extra,
  });

  it('只算所選類型，同一天多筆只算一天', () => {
    const list = [day('2026-12-20', 'run'), day('2026-12-20', 'run'), day('2026-12-21', 'walk')];
    expect(countActiveDays(list, 'run')).toBe(1);
    expect(countActiveDays(list, 'walk')).toBe(1);
    expect(countActiveDays(list, 'ride')).toBe(0);
  });

  it('AC-FRND-11 已隱藏與已刪除的紀錄不計入', () => {
    const list = [
      day('2026-12-20', 'run'),
      day('2026-12-21', 'run', { isHidden: true }),
      day('2026-12-22', 'run', { isDeleted: true }),
    ];
    expect(countActiveDays(list, 'run')).toBe(1);
  });
});

describe('toFriend（NFR-FRND-01 後端過濾，隱藏的項目不外露）', () => {
  const source: FriendSource = {
    id: '2f6a4b0e-6f0b-4a64-9a43-0c5b9f1d2a11',
    name: '小美',
    look: {
      colorId: 'default',
      faceId: null,
      hatId: null,
      accessoryId: null,
      sockId: null,
      specialId: null,
    },
    activityType: 'run',
    period: 'day',
    items: [
      { key: 'activeDays', visible: true },
      { key: 'character', visible: true },
      { key: 'badges', visible: false },
      { key: 'outfits', visible: true },
    ],
    lastSeenAt: at('2026-12-23T08:00:00'),
    outfitCount: 6,
    showcaseBadgeIds: ['first-run'],
    badgeCount: 7,
    activities: [{ localDate: '2026-12-20', type: 'run', isHidden: false, isDeleted: false }],
  };

  it('AC-FRND-08、09 只含顯示的項目，順序依對方排好的順序', () => {
    const friend = toFriend(source, null, NOW, TZ);
    expect(friend.items).toEqual(['activeDays', 'character', 'outfits']);
    expect(friend.badgeCount).toBeUndefined();
    expect(friend.activeDays).toBe(1);
    expect(friend.lastSeen).toBe('today');
    expect(friend.outfitCount).toBe(6);
    expect(JSON.stringify(friend)).not.toContain('"badgeCount"');
  });

  it('備註原樣帶回，只有自己看得到', () => {
    expect(toFriend(source, '阿明', NOW, TZ).remark).toBe('阿明');
  });
});

describe('moveItem（FR-FRND-18）', () => {
  it('前移、後移', () => {
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
    expect(moveItem(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
  });

  it('超出範圍或位置不變時原樣回傳，且不修改原陣列', () => {
    const original = ['a', 'b', 'c'];
    expect(moveItem(original, 0, 0)).toEqual(['a', 'b', 'c']);
    expect(moveItem(original, 0, -1)).toEqual(['a', 'b', 'c']);
    expect(moveItem(original, 2, 3)).toEqual(['a', 'b', 'c']);
    expect(original).toEqual(['a', 'b', 'c']);
  });
});
