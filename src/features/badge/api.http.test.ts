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

  it('依類型與單位分區', async () => {
    respond(
      { ...ROW, unit: 'min' },
      { ...ROW, unit: 'times' },
      { ...ROW, category: 'streak', unit: 'weeks' },
      { ...ROW, category: 'limited', progress: null, target: null, unit: null },
    );

    const { items } = await httpBadgeApi.getBadges({});

    expect(items.map((item) => item.group)).toEqual(['sport', 'record', 'record', 'other']);
  });

  it('回應格式不符時丟出錯誤', async () => {
    respond({ ...ROW, unit: 'mile' });

    await expect(httpBadgeApi.getBadges({})).rejects.toMatchObject({ code: 'unknown' });
  });
});
