// 登入後 API 的頻率限制（NFR-COM-13；spec api-gateway「Signed-in requests are limited per user per minute」）。
// 共用的 api 把上限調高，這裡另建低上限的 app（讀取 3、一般寫入 2、重的寫入 1），範例表再用正式上限各跑一次。
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../functions/api/app.ts';
import { DEFAULT_RATE_LIMITS } from '../functions/api/rateLimit.ts';
import { callApi, createTestDeps } from './helpers/api.ts';
import { insertProfile } from './helpers/fixtures.ts';
import { createTestUser, type TestUser } from './helpers/testUser.ts';

const limited = createApp({
  ...createTestDeps(),
  rateLimits: { read: 3, write: 2, heavy: 1 },
});

// spec 範例表用正式上限（讀取 120、一般寫入 30、重的寫入 10）
const defaults = createApp({ ...createTestDeps(), rateLimits: DEFAULT_RATE_LIMITS });

let user: TestUser;
let other: TestUser;

beforeEach(async () => {
  user = await createTestUser();
  other = await createTestUser();
  await insertProfile(user.id);
  await insertProfile(other.id);
});

afterEach(async () => {
  await user?.cleanup();
  await other?.cleanup();
});

const requests = {
  read: () => ['GET /activities', {}] as const,
  write: () => ['PATCH /me/profile', { body: { heightCm: 170 } }] as const,
  heavy: () => ['POST /activities/import-gpx', { body: new FormData() }] as const,
};

async function send(group: keyof typeof requests, who: TestUser = user) {
  const [route, options] = requests[group]();
  return callApi(route, { ...options, user: who, app: limited });
}

describe('NFR-COM-13 a request over the per-minute limit is rejected with Retry-After', () => {
  it.each([
    ['read', 3],
    ['write', 2],
    ['heavy', 1],
  ] as const)('%s：前 %i 次照常，再一次回 429', async (group, limit) => {
    for (let call = 0; call < limit; call += 1) {
      expect((await send(group)).status).not.toBe(429);
    }

    const over = await send(group);

    expect(over.status).toBe(429);
    expect(over.body).toEqual({ error: { code: 'rate_limited' } });
    const retryAfter = Number(over.headers.get('Retry-After'));
    expect(retryAfter).toBeGreaterThanOrEqual(1);
    expect(retryAfter).toBeLessThanOrEqual(60);
  });

  it('GPS upload counts as a heavy write', async () => {
    expect((await send('heavy')).status).not.toBe(429);
    const gps = await callApi('POST /activities/gps', { body: {}, user, app: limited });
    expect(gps.status).toBe(429);
  });
});

describe('NFR-COM-13 other users and other groups are not affected', () => {
  it('reaching the read limit leaves writes and other users alone', async () => {
    for (let call = 0; call < 3; call += 1) await send('read');
    expect((await send('read')).status).toBe(429);

    expect((await send('write')).status).not.toBe(429);
    expect((await send('read', other)).status).not.toBe(429);
  });
});

describe('NFR-COM-13 example table at the provisional limits', () => {
  async function sendMany(route: string, count: number, options = {}) {
    let last = await callApi(route, { ...options, user, app: defaults });
    for (let call = 1; call < count; call += 1) {
      last = await callApi(route, { ...options, user, app: defaults });
    }
    return last;
  }

  it.each([
    ['GET /auth/session', 120, {}, 'normal response'],
    ['GET /auth/session', 121, {}, '429 rate_limited'],
    ['PATCH /me/profile', 31, { body: { heightCm: 170 } }, '429 rate_limited'],
    ['POST /activities/import-gpx', 11, { body: new FormData() }, '429 rate_limited'],
  ] as const)(
    '%s × %i：最後一次 %s',
    async (route, count, options, expected) => {
      const last = await sendMany(route, count, options);
      if (expected === 'normal response') expect(last.status).not.toBe(429);
      else expect(last.status).toBe(429);
    },
    120_000,
  );
});
