// 11.1：紀錄列表、詳情（spec api-endpoints「Activity list and detail endpoints return the signed-in user's records」）
import { performance } from 'node:perf_hooks';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { saveActivityResults } from '../functions/_shared/activityStore.ts';
import { computeActivity, type Params } from '../functions/_shared/compute.ts';
import { callApi } from './helpers/api.ts';
import { callEndpoint, updateActivity } from './helpers/endpoint.ts';
import {
  insertProfile,
  insertRecord,
  recordWrite,
  SEED_PARAMS_VERSION,
  type RecordOptions,
} from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
const users: TestUser[] = [];

async function newUser(): Promise<TestUser> {
  const user = await createTestUser();
  users.push(user);
  await insertProfile(user.id);
  return user;
}

afterAll(async () => {
  for (const user of users) await user.cleanup();
});

interface ListItem {
  id: string;
  type: string;
  hidden: boolean;
  kcal: number;
  startedAt: number;
  elapsedSec: number;
  distanceM: number | null;
}

interface ListPage {
  items: ListItem[];
  nextCursor: string | null;
}

interface Detail {
  activity: ListItem & { editedAt: number | null };
  snapshot: { kcal: number; kcalByMet: Record<string, number> } | null;
  segments: { idx: number; status: string }[];
  edits: { editedAt: number; changes: { field: string; before: unknown; after: unknown }[] }[];
}

/** 用指定的熱量明細與區段寫入一筆紀錄（暫時的計算模組不產生明細，真正的明細在 #29） */
async function insertComputed(
  userId: string,
  options: RecordOptions,
  override: { kcalByMet?: Record<string, number>; overSpeedSegment?: boolean },
): Promise<string> {
  const activity = recordWrite(options);
  const computation = computeActivity(
    { ...activity, activityId: activity.id, weightKg: 60, track: null },
    { version: SEED_PARAMS_VERSION, params: {} as Params },
    { dailyEffortBefore: 0 },
  );
  if (override.kcalByMet) {
    computation.kcalByMet = override.kcalByMet;
    computation.kcal = Object.values(override.kcalByMet).reduce((sum, value) => sum + value, 0);
  }
  if (override.overSpeedSegment) {
    const [first] = computation.segments;
    const middle = first!.startT + (first!.endT - first!.startT) / 2;
    computation.segments = [
      { ...first!, endT: middle, durationSec: first!.durationSec / 2 },
      {
        ...first!,
        idx: 1,
        startT: middle,
        durationSec: first!.durationSec / 2,
        status: 'over_speed',
      },
    ];
  }
  await saveActivityResults(admin, {
    userId,
    activity,
    results: [{ activityId: activity.id, expectedVersion: null, reason: 'initial', computation }],
    refreshDates: [activity.localDate],
  });
  return activity.id;
}

describe('GET /activities', () => {
  let user: TestUser;

  beforeAll(async () => {
    user = await newUser();
    // 25 筆：2026-09-01 起每天一筆，跑步、健走交替
    for (let day = 0; day < 25; day += 1) {
      const date = new Date(Date.UTC(2026, 8, 1 + day)).toISOString().slice(0, 10);
      await insertRecord(user.id, { localDate: date, type: day % 2 === 0 ? 'run' : 'walk' });
    }
  });

  it('AC-HIST-01 25 records are returned as 20 and then 5', async () => {
    const started = performance.now();
    const first = await callApi<ListPage>('GET /activities', { user });
    const elapsedMs = performance.now() - started;
    console.error(`GET /activities（20 筆，Node 直連 dev 專案）：${Math.round(elapsedMs)} ms`);

    expect(first.status).toBe(200);
    expect(first.body.items).toHaveLength(20);
    const startTimes = first.body.items.map((item) => item.startedAt);
    expect(startTimes).toEqual(startTimes.toSorted((a, b) => b - a));
    expect(first.body.nextCursor).not.toBeNull();

    const second = await callApi<ListPage>(
      `GET /activities?cursor=${encodeURIComponent(first.body.nextCursor!)}`,
      { user },
    );
    expect(second.body.items).toHaveLength(5);
    expect(second.body.nextCursor).toBeNull();
    const ids = [...first.body.items, ...second.body.items].map((item) => item.id);
    expect(new Set(ids).size).toBe(25);
  });

  it('AC-HIST-02 filtering by run returns only runs', async () => {
    const response = await callApi<ListPage>('GET /activities?type=run&limit=50', { user });

    expect(response.body.items).toHaveLength(13);
    expect(response.body.items.every((item) => item.type === 'run')).toBe(true);
  });

  it('AC-HIST-03 hidden records appear only when requested', async () => {
    const other = await newUser();
    const id = await insertRecord(other.id, { localDate: '2026-11-01' });
    await admin.from('activities').update({ hidden: true }).eq('id', id);

    const without = await callApi<ListPage>('GET /activities', { user: other });
    const withHidden = await callApi<ListPage>('GET /activities?includeHidden=true', {
      user: other,
    });

    expect(without.body.items.map((item) => item.id)).not.toContain(id);
    expect(withHidden.body.items).toEqual([expect.objectContaining({ id, hidden: true })]);
  });

  it('rejects an invalid cursor', async () => {
    const response = await callApi('GET /activities?cursor=not-a-cursor', { user });

    expect(response).toMatchObject({ status: 400, body: { error: { code: 'invalid_request' } } });
  });
});

describe('GET /activities/{id}', () => {
  let user: TestUser;

  beforeAll(async () => {
    user = await newUser();
  });

  it('AC-DTL-01 the kcal breakdown adds up to the record kcal', async () => {
    const id = await insertComputed(
      user.id,
      { localDate: '2026-10-01' },
      { kcalByMet: { '4.3': 120.5, '7.0': 80 } },
    );

    const detail = await callApi<Detail>(`GET /activities/${id}`, { user });
    const list = await callApi<ListPage>('GET /activities', { user });

    expect(detail.status).toBe(200);
    const listed = list.body.items.find((item) => item.id === id)!;
    expect(detail.body.activity).toMatchObject(listed);
    const subtotal = Object.values(detail.body.snapshot!.kcalByMet).reduce((a, b) => a + b, 0);
    expect(subtotal).toBeCloseTo(detail.body.activity.kcal, 1);
    expect(JSON.stringify(detail.body)).not.toMatch(/effort|coef/i);
  });

  it('AC-DTL-02 an over-speed segment is returned with its status', async () => {
    const id = await insertComputed(
      user.id,
      { localDate: '2026-10-02' },
      { overSpeedSegment: true },
    );

    const detail = await callApi<Detail>(`GET /activities/${id}`, { user });

    expect(detail.body.segments.map((segment) => segment.status)).toEqual([
      'counted',
      'over_speed',
    ]);
  });

  it('AC-DTL-03 the edit history shows the type change', async () => {
    const id = await insertRecord(user.id, {
      localDate: '2026-10-03',
      type: 'walk',
      source: 'gpx',
    });
    const { data } = await admin.from('activities').select('version').eq('id', id).single();
    await callEndpoint(updateActivity, user, {
      activityId: id,
      version: data!.version,
      changes: { type: 'run' },
    });

    const detail = await callApi<Detail>(`GET /activities/${id}`, { user });

    expect(detail.body.activity.editedAt).not.toBeNull();
    expect(detail.body.edits).toHaveLength(1);
    expect(detail.body.edits[0]!.changes).toEqual([
      { field: 'type', before: 'walk', after: 'run' },
    ]);
    expect(detail.body.edits[0]!.editedAt).toBeGreaterThan(0);
  });

  it("AC-DTL-04 another user's record returns 404", async () => {
    const other = await newUser();
    const id = await insertRecord(other.id, { localDate: '2026-10-04' });

    const response = await callApi(`GET /activities/${id}`, { user });

    expect(response).toMatchObject({ status: 404, body: { error: { code: 'not_found' } } });
  });
});
