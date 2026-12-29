// 頻率限制的分類與降級（NFR-COM-13；215-abuse-protection design.md「頻率限制在 requireSession 之後依使用者計次」、
// 「超過上限回 429 並帶 Retry-After；計次失敗時放行」）：不連資料庫的部分
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EndpointError } from '../_shared/errors.ts';
import { DEFAULT_RATE_LIMITS, enforceRateLimit, rateLimitBucket } from './rateLimit.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('rate limit bucket by method and path', () => {
  it.each([
    ['GET', '/api/v1/activities', 'read'],
    ['HEAD', '/api/v1/activities', 'read'],
    ['PATCH', '/api/v1/me/profile', 'write'],
    ['DELETE', '/api/v1/tags/abc', 'write'],
    ['POST', '/api/v1/activities/import-gpx', 'heavy'],
    ['POST', '/api/v1/activities/gps', 'heavy'],
    ['POST', '/api/v1/activities/manual', 'write'],
    ['GET', '/api/v1/activities/gps-points', 'read'],
  ])('%s %s is %s', (method, path, bucket) => {
    expect(rateLimitBucket(method, path)).toBe(bucket);
  });

  it('uses the provisional per-minute limits from NFR-COM-13 by default', () => {
    expect(DEFAULT_RATE_LIMITS).toEqual({ read: 120, write: 30, heavy: 10 });
  });
});

function fakeAdmin(result: { data: unknown; error: unknown }) {
  const rpc = vi.fn(async () => result);
  return { admin: { rpc } as unknown as SupabaseClient, rpc };
}

describe('enforceRateLimit', () => {
  it('counts the request with the limit of its group', async () => {
    const { admin, rpc } = fakeAdmin({ data: 0, error: null });

    await enforceRateLimit(
      { admin, rateLimits: DEFAULT_RATE_LIMITS },
      'POST',
      '/api/v1/activities/gps',
      'user-1',
    );

    expect(rpc).toHaveBeenCalledWith('consume_api_quota', {
      p_user_id: 'user-1',
      p_bucket: 'heavy',
      p_limit: 10,
    });
  });

  it('throws rate_limited with the seconds to wait when over the limit', async () => {
    const { admin } = fakeAdmin({ data: 42, error: null });

    const error = await enforceRateLimit(
      { admin, rateLimits: DEFAULT_RATE_LIMITS },
      'GET',
      '/api/v1/activities',
      'user-1',
    ).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(EndpointError);
    expect(error).toMatchObject({ code: 'rate_limited', status: 429, retryAfterSec: 42 });
  });

  it('rate limit lets the request through when counting fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { admin } = fakeAdmin({ data: null, error: { message: 'database unavailable' } });

    await expect(
      enforceRateLimit(
        { admin, rateLimits: DEFAULT_RATE_LIMITS },
        'GET',
        '/api/v1/activities',
        'u',
      ),
    ).resolves.toBeUndefined();
    expect(log).toHaveBeenCalled();
  });
});
