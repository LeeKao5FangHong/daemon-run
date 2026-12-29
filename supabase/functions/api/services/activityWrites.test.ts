import type { SupabaseClient } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { CreateGpsActivityRequest } from '../../../../src/types/api/activities.ts';
import { buildTrack } from '../../../tests/helpers/buildTrack.ts';
import { LATEST_PARAMS } from '../../../tests/helpers/params.ts';
import type * as ActivityStore from '../../_shared/activityStore.ts';
import { saveNewActivity } from '../../_shared/createActivity.ts';
import { uploadGpsActivity } from './activityWrites.ts';

vi.mock('../../_shared/activityStore.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof ActivityStore>()),
  getProfile: vi.fn(async () => ({ timezone: 'Asia/Taipei', weightKg: 60 })),
  getComputeContext: vi.fn(async () => ({ paramSet: LATEST_PARAMS })),
  assertOwnTags: vi.fn(async () => undefined),
}));
vi.mock('../../_shared/createActivity.ts', () => ({ saveNewActivity: vi.fn() }));

const USER_ID = '22222222-2222-4222-8222-222222222222';
const ACTIVITY_ID = '6f1a3e9c-2b7d-4c41-9a43-0d1e5b7c8f20';
const T0 = Date.parse('2026-12-01T00:00:00Z');

/** activities 依序回傳 rows 的每一列：null 表示還沒有這個 id */
function fakeDb(rows: unknown[]) {
  const queue = [...rows];
  return {
    from: () => {
      const builder = {
        select: () => builder,
        eq: () => builder,
        maybeSingle: async () => ({ data: queue.shift() ?? null, error: null }),
      };
      return builder;
    },
  } as unknown as SupabaseClient;
}

function request(): CreateGpsActivityRequest {
  const { track, endedAt } = buildTrack({ startedAt: T0, parts: [{ sec: 15 * 60, kmh: 5 }] });
  return {
    id: ACTIVITY_ID,
    type: 'walk',
    startedAt: T0,
    endedAt,
    endReason: 'manual',
    pauses: [],
    track,
  };
}

describe('uploadGpsActivity', () => {
  beforeEach(() => {
    vi.mocked(saveNewActivity).mockReset();
  });

  it('FR-REC-21 returns the record another request with the same id created first (23505)', async () => {
    vi.mocked(saveNewActivity).mockRejectedValue({ code: '23505' });
    const db = fakeDb([
      null,
      { user_id: USER_ID, source: 'web_gps', deleted_at: null, version: 1, kcal: '52.3' },
    ]);

    await expect(uploadGpsActivity(db, USER_ID, request())).resolves.toEqual({
      activityId: ACTIVITY_ID,
      version: 1,
      kcal: 52.3,
      brokenRecords: [],
      previousRecords: {},
      badges: [],
      // 荷包蛋在第一次上傳時已發放，重送不再列出
      coins: { items: [], isTooOld: false },
    });
    expect(saveNewActivity).toHaveBeenCalledTimes(1);
  });

  it('rethrows other save errors', async () => {
    const failure = { code: '22003' };
    vi.mocked(saveNewActivity).mockRejectedValue(failure);

    await expect(uploadGpsActivity(fakeDb([null]), USER_ID, request())).rejects.toBe(failure);
  });
});
