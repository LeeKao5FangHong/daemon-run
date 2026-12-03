// 6.6：隱藏、取消隱藏、刪除、還原端點
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { setActivityState } from '../functions/activities-set-state/handler.ts';
import { callEndpoint } from './helpers/endpoint.ts';
import { insertProfile, insertRecord } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
let user: TestUser;

beforeAll(async () => {
  user = await createTestUser();
  await insertProfile(user.id);
});

afterAll(async () => {
  await user?.cleanup();
});

async function version(id: string): Promise<number> {
  const { data, error } = await admin.from('activities').select('version').eq('id', id).single();
  if (error) throw error;
  return data.version;
}

async function setState(id: string, action: string) {
  return callEndpoint(setActivityState, user, {
    activityId: id,
    version: await version(id),
    action,
  });
}

async function recomputeCount(activityId: string): Promise<number> {
  const { count } = await admin
    .from('effort_snapshots')
    .select('*', { count: 'exact', head: true })
    .eq('activity_id', activityId)
    .eq('reason', 'recompute');
  return count ?? 0;
}

async function dayCount(localDate: string): Promise<number> {
  const { data } = await admin
    .from('daily_summaries')
    .select('activity_count')
    .eq('user_id', user.id)
    .eq('local_date', localDate)
    .single();
  return data?.activity_count ?? 0;
}

describe('activities-set-state', () => {
  it('AC-EFF-04 deleting the earlier record recomputes the later one', async () => {
    const earlier = await insertRecord(user.id, { localDate: '2026-10-01' });
    const later = await insertRecord(user.id, { localDate: '2026-10-01', startOffsetMin: 120 });
    const steps: [action: string, laterRecomputes: number, countedRecords: number][] = [
      ['hide', 1, 1],
      ['unhide', 2, 2],
      ['delete', 3, 1],
      ['restore', 4, 2],
    ];

    for (const [action, laterRecomputes, countedRecords] of steps) {
      const response = await setState(earlier, action);
      expect(response.status, action).toBe(200);
      expect(await recomputeCount(later), action).toBe(laterRecomputes);
      expect(await dayCount('2026-10-01'), action).toBe(countedRecords);
    }
  });

  it('AC-EDIT-05 hiding the longest record removes it from personal records', async () => {
    const other = await createTestUser();
    try {
      await insertProfile(other.id);
      const longest = await insertRecord(other.id, { localDate: '2026-10-05', distanceM: 15000 });
      await insertRecord(other.id, { localDate: '2026-10-06', distanceM: 8000 });
      const records = async () => {
        const { data } = await other.client.rpc('get_personal_records');
        const { data: trend } = await other.client.rpc('get_trend_summary', {
          p_period: 'week',
          p_anchor_date: '2026-10-05',
        });
        return [data.longestDistance.value, trend.current.activityCount];
      };
      const call = async (action: string) =>
        callEndpoint(setActivityState, other, {
          activityId: longest,
          version: await version(longest),
          action,
        });

      await call('hide');
      expect(await records()).toEqual([8000, 1]);
      await call('unhide');
      expect(await records()).toEqual([15000, 2]);
    } finally {
      await other.cleanup();
    }
  });

  it('AC-EDIT-06 a deleted record can be restored', async () => {
    const id = await insertRecord(user.id, { localDate: '2026-10-10' });
    const listed = async () => {
      const { data } = await user.client
        .from('activities')
        .select('id')
        .is('deleted_at', null)
        .eq('id', id);
      return data!.length;
    };
    const recentlyDeleted = async () => {
      const { data } = await user.client
        .from('activities')
        .select('id, deleted_at')
        .not('deleted_at', 'is', null)
        .eq('id', id);
      return data!;
    };

    await setState(id, 'delete');
    expect(await listed()).toBe(0);
    const [deleted] = await recentlyDeleted();
    const remainingDays = Math.ceil(
      (Date.parse(deleted.deleted_at) + 30 * 86_400_000 - Date.now()) / 86_400_000,
    );
    expect(remainingDays).toBe(30);

    await setState(id, 'restore');
    expect(await listed()).toBe(1);
  });

  it('AC-EDIT-07 a record deleted 30 days ago cannot be restored', async () => {
    const id = await insertRecord(user.id, { localDate: '2026-10-12' });
    await setState(id, 'delete');
    // 多 1 分鐘，避免本機與資料庫的時鐘誤差落在 30 天的邊界上
    const { error } = await admin
      .from('activities')
      .update({ deleted_at: new Date(Date.now() - 30 * 86_400_000 - 60_000).toISOString() })
      .eq('id', id);
    if (error) throw error;

    const { data } = await user.client.from('activities').select('id').eq('id', id);
    const response = await setState(id, 'restore');

    expect(data).toEqual([]);
    expect(response).toEqual({ status: 404, body: { error: { code: 'not_found' } } });
  });
});
