import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { grantActivityCoins } from './coins.ts';

function fakeAdmin(result: { data: unknown; error: { message: string } | null }) {
  const rpc = vi.fn(async () => result);
  return { admin: { rpc } as unknown as SupabaseClient, rpc };
}

afterEach(() => vi.restoreAllMocks());

describe('grantActivityCoins', () => {
  it('AC-COIN-03 回傳資料庫這次發放的運動獎勵與目標獎勵', async () => {
    const reward = {
      items: [
        { type: 'activity', amount: 10 },
        { type: 'daily_goal', amount: 5 },
      ],
      isTooOld: false,
    };
    const { admin, rpc } = fakeAdmin({ data: reward, error: null });

    await expect(grantActivityCoins(admin, 'user-1', 'activity-1')).resolves.toEqual(reward);
    expect(rpc).toHaveBeenCalledWith('grant_activity_coins', {
      p_user_id: 'user-1',
      p_activity_id: 'activity-1',
    });
  });

  it('AC-COIN-07 超過 7 天的紀錄回傳 isTooOld', async () => {
    const { admin } = fakeAdmin({ data: { items: [], isTooOld: true }, error: null });

    await expect(grantActivityCoins(admin, 'user-1', 'activity-1')).resolves.toEqual({
      items: [],
      isTooOld: true,
    });
  });

  it('發放失敗時不讓新增紀錄失敗，回傳沒有獎勵', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { admin } = fakeAdmin({ data: null, error: { message: 'timeout' } });

    await expect(grantActivityCoins(admin, 'user-1', 'activity-1')).resolves.toEqual({
      items: [],
      isTooOld: false,
    });
  });
});
