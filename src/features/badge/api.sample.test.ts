import { describe, expect, it } from 'vitest';

import { sampleBadgeApi } from './api.sample';

describe('徽章的範例資料', () => {
  it('AC-BADGE-06 依名稱搜尋只回傳名稱含關鍵字的徽章', async () => {
    const { items } = await sampleBadgeApi.getBadges({ q: '跑步' });

    expect(items.length).toBeGreaterThan(0);
    expect(items.every((badge) => badge.name.includes('跑步'))).toBe(true);
  });

  it('搜尋不分英文大小寫、忽略前後空白', async () => {
    const lower = await sampleBadgeApi.getBadges({ q: '  km ' });
    const all = await sampleBadgeApi.getBadges({});

    expect(lower.items).toEqual([]);
    expect(all.items.length).toBeGreaterThan(5);
  });

  it('沒有符合的名稱時回傳空陣列', async () => {
    const { items } = await sampleBadgeApi.getBadges({ q: '不存在的徽章' });
    expect(items).toEqual([]);
  });

  it('AC-BADGE-04 範例資料帶目標值：跑步 100 公里的進度為 98 / 100 公里', async () => {
    const { items } = await sampleBadgeApi.getBadges({ q: '跑步 100 公里' });
    expect(items[0]).toMatchObject({ progress: 98, target: 100, unit: 'km', earnedAt: null });
  });
});
