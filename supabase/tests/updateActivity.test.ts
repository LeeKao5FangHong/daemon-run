// 6.5：編修紀錄端點
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { evaluateBadges } from '../functions/_shared/badges.ts';
import { callEndpoint, updateActivity } from './helpers/endpoint.ts';
import { insertProfile, insertRecord } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

// 這裡只看端點有沒有呼叫徽章判斷，判斷本身在 _shared/badges.test.ts
vi.mock('../functions/_shared/badges.ts', () => ({ evaluateBadges: vi.fn(async () => []) }));

const admin = createAdminClient();
let user: TestUser;

beforeAll(async () => {
  user = await createTestUser();
  await insertProfile(user.id);
});

afterAll(async () => {
  await user?.cleanup();
});

async function activityRow(id: string) {
  const { data, error } = await admin
    .from('activities')
    .select('version, type, note, elapsed_sec, distance_m, kcal, edited_at, current_snapshot_id')
    .eq('id', id)
    .single();
  if (error) throw error;
  return data;
}

async function snapshotReasons(activityId: string): Promise<string[]> {
  const { data, error } = await admin
    .from('effort_snapshots')
    .select('reason')
    .eq('activity_id', activityId)
    .order('computed_at');
  if (error) throw error;
  return data.map((row) => row.reason);
}

describe('activities-update', () => {
  it('AC-EDIT-01 changing the type is recomputed and logged', async () => {
    const id = await insertRecord(user.id, {
      localDate: '2026-11-01',
      type: 'walk',
      source: 'gpx',
    });
    const { version } = await activityRow(id);

    const response = await callEndpoint(updateActivity, user, {
      activityId: id,
      version,
      changes: { type: 'run' },
    });

    expect(response.status).toBe(200);
    const row = await activityRow(id);
    expect(row.type).toBe('run');
    expect(row.edited_at).not.toBeNull();
    expect(await snapshotReasons(id)).toEqual(['initial', 'edit']);
    const { data: edits } = await admin
      .from('activity_edits')
      .select('changes, snapshot_id')
      .eq('activity_id', id);
    expect(edits).toEqual([
      {
        changes: [{ field: 'type', before: 'walk', after: 'run' }],
        snapshot_id: row.current_snapshot_id,
      },
    ]);
  });

  it('AC-EDIT-02 track-derived fields are read-only', async () => {
    const id = await insertRecord(user.id, {
      localDate: '2026-11-02',
      source: 'gpx',
      distanceM: 5000,
    });
    const before = await activityRow(id);

    const response = await callEndpoint(updateActivity, user, {
      activityId: id,
      version: before.version,
      changes: { distanceM: 6000, ascentM: 30 },
    });

    expect(response).toEqual({ status: 422, body: { error: { code: 'field_read_only' } } });
    expect(await activityRow(id)).toEqual(before);
  });

  it('AC-EDIT-03 shortening a manual record under 10 minutes is rejected', async () => {
    const id = await insertRecord(user.id, { localDate: '2026-11-03', elapsedSec: 1800 });
    const before = await activityRow(id);

    const response = await callEndpoint(updateActivity, user, {
      activityId: id,
      version: before.version,
      changes: { elapsedSec: 300 },
    });

    expect(response).toEqual({ status: 422, body: { error: { code: 'duration_too_short' } } });
    expect(await activityRow(id)).toEqual(before);
  });

  // #146：平均速度 = 距離 ÷ 移動時間（02-activity README），改距離或時長後要跟著更新
  it.each([
    { changes: { distanceM: 6000 }, expected: 3.333 },
    { changes: { elapsedSec: 2400 }, expected: 2.167 },
  ])(
    'FR-EDIT-02 editing a manual record updates avg_speed_mps ($changes)',
    async ({ changes, expected }) => {
      const id = await insertRecord(user.id, {
        localDate: '2026-11-03',
        elapsedSec: 1800,
        distanceM: 5200,
      });
      const { version } = await activityRow(id);

      const response = await callEndpoint(updateActivity, user, {
        activityId: id,
        version,
        changes,
      });

      expect(response.status).toBe(200);
      const { data, error } = await admin
        .from('activities')
        .select('avg_speed_mps')
        .eq('id', id)
        .single();
      if (error) throw error;
      expect(Number(data.avg_speed_mps)).toBe(expected);
    },
  );

  it('AC-EDIT-04 editing the earlier record updates the same day', async () => {
    vi.mocked(evaluateBadges).mockClear();
    const earlier = await insertRecord(user.id, { localDate: '2026-11-04', elapsedSec: 1800 });
    const later = await insertRecord(user.id, {
      localDate: '2026-11-04',
      startOffsetMin: 120,
      elapsedSec: 1800,
    });
    const { version } = await activityRow(earlier);

    const response = await callEndpoint(updateActivity, user, {
      activityId: earlier,
      version,
      changes: { elapsedSec: 2400 },
    });

    expect(response.status).toBe(200);
    expect(await snapshotReasons(later)).toEqual(['initial', 'recompute']);
    const [earlierRow, laterRow] = await Promise.all([activityRow(earlier), activityRow(later)]);
    const { data: summary } = await admin
      .from('daily_summaries')
      .select('kcal')
      .eq('user_id', user.id)
      .eq('local_date', '2026-11-04')
      .single();
    expect(summary?.kcal).toBe(earlierRow.kcal + laterRow.kcal);
    // 跑步 40 分鐘、沒有距離：MET 8.0 × 60 kg × 40/60 小時
    expect(earlierRow.kcal).toBe(320);
    expect(evaluateBadges).toHaveBeenCalledWith(expect.anything(), user.id, earlier);
  });

  it('AC-EDIT-08 a save based on an outdated version is rejected', async () => {
    const id = await insertRecord(user.id, { localDate: '2026-11-05' });
    const { version } = await activityRow(id);

    const firstTab = await callEndpoint(updateActivity, user, {
      activityId: id,
      version,
      changes: { note: '第一個分頁' },
    });
    const secondTab = await callEndpoint(updateActivity, user, {
      activityId: id,
      version,
      changes: { note: '第二個分頁' },
    });

    expect(firstTab.status).toBe(200);
    expect(secondTab).toEqual({ status: 409, body: { error: { code: 'conflict' } } });
    expect((await activityRow(id)).note).toBe('第一個分頁');
  });

  it('editing only the note does not recompute', async () => {
    const id = await insertRecord(user.id, { localDate: '2026-11-06' });
    const { version } = await activityRow(id);

    await callEndpoint(updateActivity, user, {
      activityId: id,
      version,
      changes: { note: '備註' },
    });

    expect(await snapshotReasons(id)).toEqual(['initial']);
  });

  it("returns not_found for another account's record", async () => {
    const other = await createTestUser();
    try {
      await insertProfile(other.id);
      const id = await insertRecord(other.id, { localDate: '2026-11-07' });

      const response = await callEndpoint(updateActivity, user, {
        activityId: id,
        version: 2,
        changes: { note: 'x' },
      });

      expect(response).toEqual({ status: 404, body: { error: { code: 'not_found' } } });
    } finally {
      await other.cleanup();
    }
  });
});
