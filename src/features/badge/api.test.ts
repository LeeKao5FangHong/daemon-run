import { afterEach, describe, expect, it, vi } from 'vitest';

import { badgeApi } from './api';

afterEach(() => vi.unstubAllGlobals());

describe('badgeApi', () => {
  it('預設接後端 /api/v1/badges（測試的範例版替換只在 src/test/setup.ts）', async () => {
    // 拿掉 setup 換上的範例版，看實際指向的實作
    vi.mocked(badgeApi.getBadges).mockRestore();
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ items: [] })));
    vi.stubGlobal('fetch', fetchMock);

    await expect(badgeApi.getBadges({})).resolves.toEqual({ items: [] });
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/badges');
  });
});
