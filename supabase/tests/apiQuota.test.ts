// 登入後 API 的計次（NFR-COM-13；215-abuse-protection design.md
// 「次數存在 public.api_request_counts，以固定一分鐘的時間窗計算」）
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  createAdminClient,
  createAnonClient,
  createTestUser,
  type TestUser,
} from './helpers/testUser.ts';

const admin = createAdminClient();
let user: TestUser;
let other: TestUser;

beforeEach(async () => {
  user = await createTestUser();
  other = await createTestUser();
});

afterEach(async () => {
  await user?.cleanup();
  await other?.cleanup();
});

async function consume(userId: string, bucket: string, limit: number): Promise<number> {
  const { data, error } = await admin.rpc('consume_api_quota', {
    p_user_id: userId,
    p_bucket: bucket,
    p_limit: limit,
  });
  if (error) throw error;
  return data as number;
}

describe('consume_api_quota counts within a one-minute window', () => {
  it('allows up to the limit, then returns the seconds left in the window', async () => {
    const results = [];
    for (let call = 0; call < 4; call += 1) results.push(await consume(user.id, 'read', 3));

    expect(results.slice(0, 3)).toEqual([0, 0, 0]);
    expect(results[3]).toBeGreaterThanOrEqual(1);
    expect(results[3]).toBeLessThanOrEqual(60);
  });

  it('counts each user and each group separately', async () => {
    for (let call = 0; call < 3; call += 1) await consume(user.id, 'read', 3);

    expect(await consume(user.id, 'read', 3)).toBeGreaterThan(0);
    expect(await consume(user.id, 'write', 3)).toBe(0);
    expect(await consume(other.id, 'read', 3)).toBe(0);
  });

  it('starts a new window after one minute', async () => {
    for (let call = 0; call < 4; call += 1) await consume(user.id, 'heavy', 3);
    // 把時間窗往前移 61 秒，模擬一分鐘已過
    const { error } = await admin
      .from('api_request_counts')
      .update({ window_start: new Date(Date.now() - 61_000).toISOString() })
      .eq('user_id', user.id)
      .eq('bucket', 'heavy');
    if (error) throw error;

    expect(await consume(user.id, 'heavy', 3)).toBe(0);
  });

  it('the frontend roles cannot read the counts', async () => {
    await consume(user.id, 'read', 3);
    const { data } = await user.client.from('api_request_counts').select('*');
    expect(data ?? []).toEqual([]);
  });

  it('only the service role can call it', async () => {
    const anon = await createAnonClient().rpc('consume_api_quota', {
      p_user_id: user.id,
      p_bucket: 'read',
      p_limit: 3,
    });
    const signedIn = await user.client.rpc('consume_api_quota', {
      p_user_id: user.id,
      p_bucket: 'read',
      p_limit: 3,
    });

    expect(anon.error).not.toBeNull();
    expect(signedIn.error).not.toBeNull();
  });
});
