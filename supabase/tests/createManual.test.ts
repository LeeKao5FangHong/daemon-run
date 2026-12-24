// 6.2：新增手動紀錄端點
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { callEndpoint, countActivities, createManualActivity } from './helpers/endpoint.ts';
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

describe('activities-create-manual', () => {
  it('AC-REC-02 manual entry of 8 minutes is rejected', async () => {
    const before = await countActivities(user.id);

    const response = await callEndpoint(createManualActivity, user, {
      type: 'walk',
      startedAt: Date.parse('2026-11-20T02:00:00Z'),
      elapsedSec: 8 * 60,
    });

    expect(response).toEqual({ status: 422, body: { error: { code: 'duration_too_short' } } });
    expect(await countActivities(user.id)).toBe(before);
  });

  it('creates the record on the local date of the profile time zone', async () => {
    // 台北 2026-11-21 07:30
    const startedAt = Date.parse('2026-11-20T23:30:00Z');

    const response = await callEndpoint<{ activityId: string; kcal: number }>(
      createManualActivity,
      user,
      { type: 'walk', startedAt, elapsedSec: 2400, note: '晨走' },
    );

    expect(response.status).toBe(200);
    const { data } = await admin
      .from('activities')
      .select('local_date, source, has_track, elapsed_sec, distance_m, note, kcal')
      .eq('id', response.body.activityId)
      .single();
    expect(data).toEqual({
      local_date: '2026-11-21',
      source: 'manual',
      has_track: false,
      elapsed_sec: 2400,
      distance_m: null,
      note: '晨走',
      kcal: response.body.kcal,
    });
    const { data: summary } = await admin
      .from('daily_summaries')
      .select('activity_count')
      .eq('user_id', user.id)
      .eq('local_date', '2026-11-21')
      .single();
    expect(summary?.activity_count).toBe(1);
  });

  it('AC-TRD-04 a 12 km record breaks the 10 km longest distance', async () => {
    await insertRecord(user.id, { localDate: '2026-11-10', distanceM: 10000, elapsedSec: 4000 });

    const response = await callEndpoint<{ brokenRecords: string[] }>(createManualActivity, user, {
      type: 'run',
      startedAt: Date.parse('2026-11-22T02:00:00Z'),
      elapsedSec: 3600,
      distanceM: 12000,
    });

    expect(response.status).toBe(200);
    expect(response.body.brokenRecords).toContain('longestDistance');
    const { data } = await user.client.rpc('get_personal_records');
    expect(data.longestDistance.value).toBe(12000);
  });

  it('AC-NOTI-01 a record-breaking activity adds an unread notification linking to its detail', async () => {
    await admin.from('notifications').delete().eq('user_id', user.id);
    await insertRecord(user.id, { localDate: '2026-11-11', distanceM: 20000, elapsedSec: 5000 });

    const response = await callEndpoint<{ activityId: string; brokenRecords: string[] }>(
      createManualActivity,
      user,
      {
        type: 'run',
        startedAt: Date.parse('2026-11-23T02:00:00Z'),
        elapsedSec: 3600,
        distanceM: 25000,
      },
    );

    expect(response.body.brokenRecords).toContain('longestDistance');
    const { data: notifications } = await admin
      .from('notifications')
      .select('type, link, read_at')
      .eq('user_id', user.id);
    expect(notifications).toEqual([
      { type: 'personal_record', link: `/history/${response.body.activityId}`, read_at: null },
    ]);
  });

  it('rejects a request without a session or with an invalid body', async () => {
    // 帶上跨站請求防護的標頭，確認擋下的原因是沒有登入
    const anonymous = await callEndpoint(
      createManualActivity,
      null,
      { type: 'walk', startedAt: 0, elapsedSec: 900 },
      { 'X-Requested-With': 'daemon-run' },
    );
    const invalid = await callEndpoint(createManualActivity, user, { type: 'swim' });

    expect(anonymous.body).toEqual({ error: { code: 'unauthorized' } });
    expect(invalid).toEqual({ status: 400, body: { error: { code: 'invalid_request' } } });
  });
});
