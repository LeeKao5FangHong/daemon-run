// 11.1：紀錄列表、詳情（spec api-endpoints「Activity list and detail endpoints return the signed-in user's records」）
import { performance } from 'node:perf_hooks';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { callApi } from './helpers/api.ts';
import { callEndpoint, updateActivity } from './helpers/endpoint.ts';
import { insertProfile, insertRecord } from './helpers/fixtures.ts';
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
  snapshot: {
    kcal: number;
    kcalByMet: Record<string, number>;
    kcalBreakdown: {
      minKmh: number;
      maxKmh: number | null;
      met: number;
      durationSec: number;
      kcal: number;
    }[];
  } | null;
  segments: { idx: number; status: string }[];
  edits: { editedAt: number; changes: { field: string; before: unknown; after: unknown }[] }[];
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

  it('AC-KCAL-07 the kcal breakdown adds up to the record kcal', async () => {
    const id = await insertRecord(user.id, { localDate: '2026-10-01', distanceM: 5000 });

    const detail = await callApi<Detail>(`GET /activities/${id}`, { user });
    const list = await callApi<ListPage>('GET /activities', { user });

    expect(detail.status).toBe(200);
    const listed = list.body.items.find((item) => item.id === id)!;
    expect(detail.body.activity).toMatchObject(listed);
    // 跑步 5 km、30 分鐘：10 km/h，MET 9.8
    expect(detail.body.snapshot!.kcalBreakdown).toEqual([
      { minKmh: 9, maxKmh: 12, met: 9.8, durationSec: 1800, kcal: 294 },
    ]);
    const subtotal = detail.body.snapshot!.kcalBreakdown.reduce((sum, row) => sum + row.kcal, 0);
    expect(Math.abs(subtotal - detail.body.activity.kcal)).toBeLessThanOrEqual(1);
    expect(detail.body.snapshot!.kcalByMet).toEqual({ '9.8': 30 });
    expect(JSON.stringify(detail.body)).not.toMatch(/effort|coef/i);
  });

  it('AC-DTL-02 an over-speed segment is returned with its status', async () => {
    // 手動跑步 30 分鐘 15 km（30 km/h）超過跑步上限 25 km/h，每一段都是 over_speed
    const id = await insertRecord(user.id, { localDate: '2026-10-02', distanceM: 15000 });

    const detail = await callApi<Detail>(`GET /activities/${id}`, { user });

    expect(detail.body.segments).toHaveLength(30);
    expect(new Set(detail.body.segments.map((segment) => segment.status))).toEqual(
      new Set(['over_speed']),
    );
    expect(detail.body.activity.kcal).toBe(0);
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
