import { describe, expect, it } from 'vitest';

import { DEFAULT_DISPLAY_ITEMS, friendSchema, profileDisplaySchema, remarkSchema } from './friends';

describe('remarkSchema（FR-FRND-11，暫定 20 字）', () => {
  it.each([
    ['剛好 20 字', '字'.repeat(20), true],
    ['21 字', '字'.repeat(21), false],
    ['20 個 emoji 以 20 字計', '😀'.repeat(20), true],
    ['空字串代表刪除備註', '', true],
    ['前後空白不計入', `  ${'字'.repeat(20)}  `, true],
  ])('AC-FRND-14 備註最多 20 字：%s', (_, value, ok) => {
    expect(remarkSchema.safeParse(value).success).toBe(ok);
  });
});

describe('profileDisplaySchema（FR-FRND-15..18）', () => {
  it('預設順序為角色展示、服飾數量、徽章持有數、徽章展示、累積運動日，全部顯示', () => {
    expect(DEFAULT_DISPLAY_ITEMS.map((item) => item.key)).toEqual([
      'character',
      'outfits',
      'badges',
      'badgeShowcase',
      'activeDays',
    ]);
    expect(DEFAULT_DISPLAY_ITEMS.every((item) => item.visible)).toBe(true);
  });

  it('接受三種運動類型，其他類型被拒', () => {
    const items = [...DEFAULT_DISPLAY_ITEMS];
    for (const activityType of ['walk', 'run', 'ride']) {
      expect(profileDisplaySchema.safeParse({ activityType, items }).success).toBe(true);
    }
    expect(profileDisplaySchema.safeParse({ activityType: 'swim', items }).success).toBe(false);
  });

  it('徽章展示最多 5 枚，沒設定就是空的', () => {
    const items = [...DEFAULT_DISPLAY_ITEMS];
    const base = { activityType: 'run', items };
    expect(profileDisplaySchema.parse(base).showcaseBadgeIds).toEqual([]);
    const five = ['a', 'b', 'c', 'd', 'e'];
    expect(profileDisplaySchema.safeParse({ ...base, showcaseBadgeIds: five }).success).toBe(true);
    expect(
      profileDisplaySchema.safeParse({ ...base, showcaseBadgeIds: [...five, 'f'] }).success,
    ).toBe(false);
  });

  it('展示項目不可重複或缺少', () => {
    const duplicated = [
      { key: 'character', visible: true },
      { key: 'character', visible: true },
      { key: 'badges', visible: true },
      { key: 'activeDays', visible: true },
    ];
    expect(profileDisplaySchema.safeParse({ activityType: 'run', items: duplicated }).success).toBe(
      false,
    );
    expect(
      profileDisplaySchema.safeParse({ activityType: 'run', items: duplicated.slice(0, 3) })
        .success,
    ).toBe(false);
  });
});

describe('friendSchema（NFR-FRND-01）', () => {
  it('隱藏的項目對應的欄位可以不出現', () => {
    const friend = {
      id: '2f6a4b0e-6f0b-4a64-9a43-0c5b9f1d2a11',
      name: '小美',
      remark: null,
      look: { colorId: 'default', faceId: null, hatId: null, accessoryId: null, sockId: null },
      activityType: 'run',
      period: 'day',
      isFavorite: false,
      isNudgedToday: false,
      items: ['activeDays'],
      activeDays: 5,
    };
    const parsed = friendSchema.parse(friend);
    expect(parsed.badgeCount).toBeUndefined();
    expect(parsed.outfitCount).toBeUndefined();
  });
});
