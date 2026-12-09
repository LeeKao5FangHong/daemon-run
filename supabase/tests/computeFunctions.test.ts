// 5.2、5.3：get_compute_context 與 save_activity_results 只授權給 service role，寫入為單一交易。
import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  getComputeContext,
  saveActivityResults,
  type ActivityWrite,
  type SavePayload,
} from '../functions/_shared/activityStore.ts';
import { computeActivity } from '../functions/_shared/compute.ts';
import { SEED_PARAMS_VERSION } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
let user: TestUser;

beforeAll(async () => {
  user = await createTestUser();
  const { error } = await admin
    .from('profiles')
    .insert({ id: user.id, nickname: '測試', weight_kg: 60, timezone: 'Asia/Taipei' });
  if (error) throw error;
});

afterAll(async () => {
  await user?.cleanup();
});

function manualActivity(overrides: Partial<ActivityWrite> = {}): ActivityWrite {
  const startedAt = Date.parse('2026-12-01T02:00:00Z');
  const endedAt = startedAt + 30 * 60_000;
  return {
    id: randomUUID(),
    expectedVersion: null,
    type: 'walk',
    source: 'manual',
    startedAt,
    endedAt,
    rawStartedAt: startedAt,
    rawEndedAt: endedAt,
    timezone: 'Asia/Taipei',
    localDate: '2026-12-01',
    elapsedSec: 1800,
    movingSec: 1800,
    distanceM: 3000,
    ascentM: null,
    descentM: null,
    avgSpeedMps: null,
    maxSpeedMps: null,
    hasTrack: false,
    note: null,
    title: '測試紀錄',
    mood: null,
    hidden: false,
    deletedAt: null,
    editedAt: null,
    ...overrides,
  };
}

function createPayload(activity: ActivityWrite): SavePayload {
  const computation = computeActivity(
    { ...activity, activityId: activity.id, weightKg: 60, track: null },
    {
      version: SEED_PARAMS_VERSION,
      params: {} as never,
    },
    { dailyEffortBefore: 0 },
  );
  return {
    userId: user.id,
    activity,
    results: [{ activityId: activity.id, expectedVersion: null, reason: 'initial', computation }],
    refreshDates: [activity.localDate],
  };
}

describe('get_compute_context', () => {
  it('frontend credentials cannot call get_compute_context', async () => {
    const { data, error } = await user.client.rpc('get_compute_context', {
      p_user_id: user.id,
      p_local_date: '2026-12-01',
    });

    expect(data).toBeNull();
    expect(error?.code).toBe('42501');
  });

  it('service role gets the seed ParamSet and the counted activities of the day', async () => {
    const activity = manualActivity();
    await saveActivityResults(admin, createPayload(activity));

    const context = await getComputeContext(admin, user.id, '2026-12-01');

    expect(context.paramSet.version).toBe(SEED_PARAMS_VERSION);
    expect(context.paramSet.params.dailySoftCap).toEqual({ threshold: 150, overflowFactor: 0.5 });
    expect(context.weightKg).toBe(60);
    expect(context.activities.map((a) => a.id)).toContain(activity.id);
    const found = context.activities.find((a) => a.id === activity.id)!;
    expect(found.startedAt).toBe(activity.startedAt);
    expect(found.weightKgUsed).toBe(60);
  });
});

describe('save_activity_results', () => {
  it('frontend credentials cannot call save_activity_results', async () => {
    const { data, error } = await user.client.rpc('save_activity_results', {
      p_payload: { userId: user.id },
    });

    expect(data).toBeNull();
    expect(error?.code).toBe('42501');
  });

  it('writes the activity, snapshot, segments and daily summary together', async () => {
    const activity = manualActivity({
      localDate: '2026-12-02',
      startedAt: Date.parse('2026-12-02T02:00:00Z'),
      endedAt: Date.parse('2026-12-02T02:30:00Z'),
    });

    const saved = await saveActivityResults(admin, createPayload(activity));

    const { data: row } = await admin
      .from('activities')
      .select('kcal, current_snapshot_id, version')
      .eq('id', activity.id)
      .single();
    expect(row).toEqual({
      kcal: 150,
      current_snapshot_id: saved.snapshots[activity.id],
      version: saved.versions[activity.id],
    });
    const { count: segmentCount } = await admin
      .from('segments')
      .select('*', { count: 'exact', head: true })
      .eq('snapshot_id', saved.snapshots[activity.id]);
    expect(segmentCount).toBe(1);
    const { data: summary } = await admin
      .from('daily_summaries')
      .select('kcal, activity_count, moving_sec, distance_m_by_type')
      .eq('user_id', user.id)
      .eq('local_date', '2026-12-02')
      .single();
    expect(summary).toEqual({
      kcal: 150,
      activity_count: 1,
      moving_sec: 1800,
      distance_m_by_type: { walk: 3000 },
    });
  });

  it('leaves no rows behind when a write fails midway', async () => {
    const activity = manualActivity({
      localDate: '2026-12-03',
      startedAt: Date.parse('2026-12-03T02:00:00Z'),
      endedAt: Date.parse('2026-12-03T02:30:00Z'),
    });
    const payload = createPayload(activity);
    // 區段狀態不合 check，寫到區段時失敗；此時紀錄與快照已經寫入
    payload.results![0].computation.segments[0].status = 'bogus' as never;

    await expect(saveActivityResults(admin, payload)).rejects.toMatchObject({ code: '23514' });

    const { count: activities } = await admin
      .from('activities')
      .select('*', { count: 'exact', head: true })
      .eq('id', activity.id);
    const { count: snapshots } = await admin
      .from('effort_snapshots')
      .select('*', { count: 'exact', head: true })
      .eq('activity_id', activity.id);
    const { count: summaries } = await admin
      .from('daily_summaries')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('local_date', '2026-12-03');
    expect([activities, snapshots, summaries]).toEqual([0, 0, 0]);
  });

  it('rejects an update based on an outdated version with conflict', async () => {
    const activity = manualActivity({
      localDate: '2026-12-04',
      startedAt: Date.parse('2026-12-04T02:00:00Z'),
      endedAt: Date.parse('2026-12-04T02:30:00Z'),
    });
    const saved = await saveActivityResults(admin, createPayload(activity));
    const current = saved.versions[activity.id];

    await saveActivityResults(admin, {
      userId: user.id,
      activity: { ...activity, expectedVersion: current, note: '第一次' },
    });

    await expect(
      saveActivityResults(admin, {
        userId: user.id,
        activity: { ...activity, expectedVersion: current, note: '第二次' },
      }),
    ).rejects.toMatchObject({ code: 'conflict' });
    const { data } = await admin.from('activities').select('note').eq('id', activity.id).single();
    expect(data?.note).toBe('第一次');
  });
});
