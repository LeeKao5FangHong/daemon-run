import { afterEach, describe, expect, it, vi } from 'vitest';

import { httpBadgeApi } from './api.http';

const ROW = {
  id: '00000000-0000-4000-8000-000000000001',
  name: '跑步 100 公里',
  description: '累計跑步 100 公里',
  iconUrl: 'https://example.com/badge.svg',
  category: 'count',
  earnedAt: null,
  progress: 98,
  target: 100,
  unit: 'km',
  activityType: 'run',
};

function respond(...rows: object[]) {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ items: rows })));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('httpBadgeApi', () => {
  it('向 /api/v1/badges 查詢並帶上搜尋字', async () => {
    const fetchMock = respond(ROW);

    const list = await httpBadgeApi.getBadges({ q: '跑步' });

    expect(fetchMock.mock.calls[0][0]).toBe(`/api/v1/badges?q=${encodeURIComponent('跑步')}`);
    expect(list.items).toEqual([{ ...ROW, group: 'sport' }]);
  });

  it('沒有搜尋字時不帶 q', async () => {
    const fetchMock = respond();

    await httpBadgeApi.getBadges({ q: '' });

    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/badges');
  });

  it('依規格的列表分區判斷：期間限定為其他，指定運動類型或距離、時長、熱量為運動，其餘為紀錄相關', async () => {
    respond(
      { ...ROW, unit: 'min', activityType: null },
      { ...ROW, unit: 'kcal', activityType: null },
      { ...ROW, name: '第一次跑步', unit: 'times', activityType: 'run' },
      { ...ROW, name: '第一次紀錄', unit: 'times', activityType: null },
      { ...ROW, category: 'streak', unit: 'weeks', activityType: null },
      { ...ROW, category: 'limited', unit: 'times', activityType: 'run' },
    );

    const { items } = await httpBadgeApi.getBadges({});

    expect(items.map((item) => item.group)).toEqual([
      'sport',
      'sport',
      'sport',
      'record',
      'record',
      'other',
    ]);
  });

  it('回應格式不符時丟出錯誤', async () => {
    respond({ ...ROW, unit: 'mile' });

    await expect(httpBadgeApi.getBadges({})).rejects.toMatchObject({ code: 'unknown' });
  });
});
