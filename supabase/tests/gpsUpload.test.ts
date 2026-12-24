// GPS 即時紀錄上傳端點（81-gps-upload-api spec「GPS recordings are uploaded once when they end」等）
import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { EndReason } from '../../src/types/enums.ts';
import { callApi } from './helpers/api.ts';
import { buildTrack, type TrackPart } from './helpers/buildTrack.ts';
import { countActivities } from './helpers/endpoint.ts';
import { insertProfile } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
const MIN = 60_000;
const HOUR = 60 * MIN;
let user: TestUser;
let other: TestUser;

beforeAll(async () => {
  user = await createTestUser();
  other = await createTestUser();
  await insertProfile(user.id);
  await insertProfile(other.id);
});

afterAll(async () => {
  await user?.cleanup();
  await other?.cleanup();
});

interface Created {
  activityId: string;
  version: number;
  kcal: number;
  brokenRecords: string[];
  badges: unknown[];
}

interface UploadOptions {
  type?: 'walk' | 'run' | 'ride';
  stepSec?: number;
  endReason?: EndReason;
  endedAt?: (built: ReturnType<typeof buildTrack>) => number;
  pauses?: { from: number; to: number }[];
  id?: string;
}

function gpsBody(startIso: string, parts: TrackPart[], options: UploadOptions = {}) {
  const built = buildTrack({ startedAt: Date.parse(startIso), parts, stepSec: options.stepSec });
  return {
    id: options.id ?? randomUUID(),
    type: options.type ?? 'walk',
    startedAt: built.startedAt,
    endedAt: options.endedAt ? options.endedAt(built) : built.endedAt,
    endReason: options.endReason ?? 'manual',
    pauses: options.pauses ?? built.pauses,
    track: built.track,
  };
}

function upload(body: Record<string, unknown>, as: TestUser = user) {
  return callApi<Created>('POST /activities/gps', { user: as, body });
}

async function stored(activityId: string) {
  const { data, error } = await admin
    .from('activities')
    .select(
      'source, end_reason, pauses, started_at, ended_at, elapsed_sec, moving_sec, distance_m, has_track, version, current_snapshot_id',
    )
    .eq('id', activityId)
    .single();
  if (error) throw error;
  return data;
}

async function segmentsOf(snapshotId: string) {
  const { data, error } = await admin
    .from('segments')
    .select('idx, start_t, end_t, duration_sec, distance_m, status')
    .eq('snapshot_id', snapshotId)
    .order('idx');
  if (error) throw error;
  return data.map((row) => ({
    ...row,
    startT: Date.parse(row.start_t),
    endT: Date.parse(row.end_t),
    distanceM: Number(row.distance_m),
  }));
}

const overlaps = (segment: { startT: number; endT: number }, pause: { from: number; to: number }) =>
  segment.startT < pause.to && segment.endT > pause.from;

describe('activities-gps-upload', () => {
  it('AC-REC-18 ending a recording sends one upload that creates the record', async () => {
    const before = await countActivities(user.id);
    const body = gpsBody('2026-11-02T00:00:00Z', [{ sec: 20 * 60, kmh: 5 }]);

    const response = await upload(body);

    expect(response.status).toBe(200);
    expect(response.body.activityId).toBe(body.id);
    expect(response.body.kcal).toBeGreaterThan(0);
    expect(await countActivities(user.id)).toBe(before + 1);
    expect(await stored(body.id)).toMatchObject({
      source: 'web_gps',
      end_reason: 'manual',
      pauses: [],
      elapsed_sec: 1200,
      has_track: true,
    });
    const list = await callApi<{ items: { id: string }[] }>('GET /activities', { user });
    expect(list.body.items.filter((item) => item.id === body.id)).toHaveLength(1);
  });

  it('AC-REC-19 two 5-minute pauses are stored and excluded from moving time and distance', async () => {
    // 健走 40 分鐘，暫停兩次各 5 分鐘；暫停時走了 200 公尺（每次 100 公尺），期間沒有定位點
    const pauseKmh = (100 / 300) * 3.6;
    const body = gpsBody('2026-11-03T00:00:00Z', [
      { sec: 600, kmh: 5.5 },
      { sec: 300, kmh: pauseKmh, pause: true },
      { sec: 900, kmh: 5.5 },
      { sec: 300, kmh: pauseKmh, pause: true },
      { sec: 300, kmh: 5.5 },
    ]);

    const response = await upload(body);

    expect(response.status).toBe(200);
    const row = await stored(body.id);
    expect(row.pauses).toEqual(body.pauses);
    expect(row.pauses).toHaveLength(2);
    expect(row.elapsed_sec).toBe(2400);
    expect(row.moving_sec).toBe(1800);
    // 30 分鐘 × 5.5 km/h = 2750 公尺；不含暫停時走的 200 公尺
    expect(Number(row.distance_m)).toBeLessThanOrEqual(2750);
    expect(Number(row.distance_m)).toBeGreaterThan(2740);
    const segments = await segmentsOf(row.current_snapshot_id);
    for (const pause of body.pauses) {
      expect(segments.some((segment) => overlaps(segment, pause))).toBe(false);
    }
  });

  it('AC-REC-19 changing the type of a paused walk keeps the pauses excluded', async () => {
    const body = gpsBody('2026-11-04T00:00:00Z', [
      { sec: 600, kmh: 6 },
      { sec: 300, kmh: 6, pause: true },
      { sec: 600, kmh: 6 },
      { sec: 300, kmh: 6, pause: true },
      { sec: 600, kmh: 6 },
    ]);
    const created = await upload(body);
    expect(created.status).toBe(200);

    const edited = await callApi<{ version: number }>(`PATCH /activities/${body.id}`, {
      user,
      body: { version: created.body.version, changes: { type: 'run' } },
    });

    expect(edited.status).toBe(200);
    const row = await stored(body.id);
    const segments = await segmentsOf(row.current_snapshot_id);
    expect(segments.reduce((sum, segment) => sum + segment.duration_sec, 0)).toBe(1800);
    for (const pause of body.pauses) {
      expect(segments.some((segment) => overlaps(segment, pause))).toBe(false);
    }
  });

  it('AC-REC-21 a 2-minute gap is signal_lost at MET 8.0 and a 25-second gap is not', async () => {
    const body = gpsBody(
      '2026-11-05T00:00:00Z',
      [
        { sec: 600, kmh: 8 },
        { sec: 120, kmh: 8, gap: true },
        { sec: 600, kmh: 8 },
        { sec: 25, kmh: 8, gap: true },
        { sec: 575, kmh: 8 },
      ],
      { type: 'run' },
    );

    const response = await upload(body);

    expect(response.status).toBe(200);
    const segments = await segmentsOf((await stored(body.id)).current_snapshot_id);
    const lost = segments.filter((segment) => segment.status === 'signal_lost');
    expect(lost.reduce((sum, segment) => sum + segment.duration_sec, 0)).toBe(120);
    expect(lost[0].startT).toBe(body.startedAt + 10 * MIN);
    expect(lost.every((segment) => segment.distanceM === 0)).toBe(true);
    // 全程 8 km/h：計入的 1800 秒與中斷的 120 秒都是 MET 8.0，60 kg → 8.0 × 60 × 1920 / 3600 = 256
    expect(response.body.kcal).toBe(256);
  });

  it('AC-REC-22 three minutes of 80-meter accuracy points are signal_lost', async () => {
    const body = gpsBody('2026-11-06T00:00:00Z', [
      { sec: 600, kmh: 5.5 },
      { sec: 180, kmh: 5.5, hAccM: 80 },
      { sec: 600, kmh: 5.5 },
    ]);

    const response = await upload(body);

    expect(response.status).toBe(200);
    const segments = await segmentsOf((await stored(body.id)).current_snapshot_id);
    const lost = segments.filter((segment) => segment.status === 'signal_lost');
    expect(lost.reduce((sum, segment) => sum + segment.duration_sec, 0)).toBeGreaterThanOrEqual(
      180,
    );
    expect(lost.every((segment) => segment.distanceM === 0)).toBe(true);
  });

  it('AC-REC-08 an idle auto-ended upload ends at the start of idling', async () => {
    // 走 30 分鐘後停在原地 60 分鐘，前端在閒置開始時自動結束
    const body = gpsBody(
      '2026-11-07T00:00:00Z',
      [
        { sec: 1800, kmh: 5 },
        { sec: 3600, kmh: 0 },
      ],
      { endReason: 'idle_auto', endedAt: (built) => built.startedAt + 30 * MIN, stepSec: 5 },
    );

    const response = await upload(body);

    expect(response.status).toBe(200);
    const row = await stored(body.id);
    expect(row.end_reason).toBe('idle_auto');
    expect(Date.parse(row.ended_at)).toBe(body.endedAt);
    expect(row.elapsed_sec).toBe(1800);
  });

  it('AC-REC-25 a 12-hour recording ended at the maximum duration is accepted', async () => {
    const body = gpsBody('2026-11-08T00:00:00Z', [{ sec: 12 * 3600, kmh: 5 }], {
      endReason: 'max_duration',
      stepSec: 10,
    });
    expect(body.endedAt - body.startedAt).toBe(12 * HOUR);

    const response = await upload(body);

    expect(response.status).toBe(200);
    expect(await stored(body.id)).toMatchObject({ end_reason: 'max_duration', elapsed_sec: 43200 });
  });

  it('NFR-REC-01 a one-hour track of 3,600 points is answered within 3 seconds', async () => {
    const body = gpsBody('2026-11-09T00:00:00Z', [{ sec: 3600, kmh: 8 }], { type: 'run' });
    expect(body.track.t).toHaveLength(3601);

    const started = performance.now();
    const response = await upload(body);
    const elapsedMs = performance.now() - started;

    expect(response.status).toBe(200);
    expect(elapsedMs).toBeLessThan(3000);
  });
});

describe('activities-gps-upload re-upload', () => {
  it('AC-REC-24 re-uploading the same id after a timeout returns the same record', async () => {
    const body = gpsBody('2026-11-10T00:00:00Z', [{ sec: 20 * 60, kmh: 5 }]);
    const before = await countActivities(user.id);

    const first = await upload(body);
    const again = await upload(body);

    expect(first.status).toBe(200);
    expect(again.status).toBe(200);
    expect(again.body).toEqual({
      activityId: body.id,
      version: first.body.version,
      kcal: first.body.kcal,
      brokenRecords: [],
      badges: [],
      coins: { items: [], isTooOld: false },
    });
    expect(await countActivities(user.id)).toBe(before + 1);
  });

  it('NFR-COM-02 an id used by another user returns not_found', async () => {
    const body = gpsBody('2026-11-11T00:00:00Z', [{ sec: 20 * 60, kmh: 5 }]);
    expect((await upload(body)).status).toBe(200);
    const mine = await countActivities(user.id);
    const theirs = await countActivities(other.id);

    const response = await upload(body, other);

    expect(response).toMatchObject({ status: 404, body: { error: { code: 'not_found' } } });
    expect(await countActivities(user.id)).toBe(mine);
    expect(await countActivities(other.id)).toBe(theirs);
  });

  it('AC-REC-24 re-uploading the id of a deleted GPS record returns not_found', async () => {
    const body = gpsBody('2026-11-17T00:00:00Z', [{ sec: 20 * 60, kmh: 5 }]);
    const first = await upload(body);
    expect(first.status).toBe(200);
    const deleted = await callApi(`POST /activities/${body.id}/delete`, {
      user,
      body: { version: first.body.version },
    });
    expect(deleted.status).toBe(200);
    const before = await countActivities(user.id);

    const response = await upload(body);

    expect(response).toMatchObject({ status: 404, body: { error: { code: 'not_found' } } });
    expect(await countActivities(user.id)).toBe(before);
    expect((await stored(body.id)).source).toBe('web_gps');
  });

  it('AC-REC-24 uploading GPS with the id of a manual record returns not_found', async () => {
    const manual = await callApi<Created>('POST /activities/manual', {
      user,
      body: { type: 'walk', startedAt: Date.parse('2026-11-18T00:00:00Z'), elapsedSec: 1800 },
    });
    expect(manual.status).toBe(200);
    const body = gpsBody('2026-11-18T02:00:00Z', [{ sec: 20 * 60, kmh: 5 }], {
      id: manual.body.activityId,
    });
    const before = await countActivities(user.id);

    const response = await upload(body);

    expect(response).toMatchObject({ status: 404, body: { error: { code: 'not_found' } } });
    expect(await countActivities(user.id)).toBe(before);
    expect((await stored(manual.body.activityId)).source).toBe('manual');
  });
});

async function expectRejected(body: Record<string, unknown>, status: number, code: string) {
  const before = await countActivities(user.id);
  const response = await upload(body);
  expect(response).toMatchObject({ status, body: { error: { code } } });
  expect(await countActivities(user.id)).toBe(before);
}

describe('activities-gps-upload rejects invalid uploads', () => {
  it('AC-REC-20 overlapping pauses or a pause outside the recording are rejected', async () => {
    const overlapping = gpsBody('2026-11-12T00:00:00Z', [{ sec: 20 * 60, kmh: 5 }]);
    overlapping.pauses = [
      { from: overlapping.startedAt + 5 * MIN, to: overlapping.startedAt + 8 * MIN },
      { from: overlapping.startedAt + 7 * MIN, to: overlapping.startedAt + 9 * MIN },
    ];
    const outside = gpsBody('2026-11-12T01:00:00Z', [{ sec: 20 * 60, kmh: 5 }]);
    outside.pauses = [{ from: outside.endedAt - MIN, to: outside.endedAt + MIN }];

    await expectRejected(overlapping, 400, 'invalid_request');
    await expectRejected(outside, 400, 'invalid_request');
  });

  it('AC-REC-23 an idle auto-ended upload ending after the last point is rejected', async () => {
    const body = gpsBody('2026-11-13T00:00:00Z', [{ sec: 30 * 60, kmh: 5 }], {
      endReason: 'idle_auto',
      endedAt: (built) => built.endedAt + 1000,
    });

    await expectRejected(body, 400, 'invalid_request');
  });

  it('AC-REC-25 a recording longer than 12 hours is rejected', async () => {
    const body = gpsBody('2026-11-14T00:00:00Z', [{ sec: 20 * 60, kmh: 5 }], {
      endedAt: (built) => built.startedAt + 12 * HOUR + 1000,
    });

    await expectRejected(body, 400, 'invalid_request');
  });

  it('FR-REC-04 a recording under 10 minutes is not stored', async () => {
    const short = gpsBody('2026-11-15T00:00:00Z', [{ sec: 8 * 60, kmh: 5 }]);
    const paused = gpsBody('2026-11-15T01:00:00Z', [
      { sec: 5 * 60, kmh: 5 },
      { sec: 6 * 60, kmh: 5, pause: true },
      { sec: 4 * 60, kmh: 5 },
    ]);

    await expectRejected(short, 422, 'duration_too_short');
    await expectRejected(paused, 422, 'duration_too_short');
  });

  it('rejects a track whose columns have different lengths', async () => {
    const body = gpsBody('2026-11-16T00:00:00Z', [{ sec: 20 * 60, kmh: 5 }]);
    body.track.lat.pop();

    await expectRejected(body, 400, 'invalid_request');
  });
});
