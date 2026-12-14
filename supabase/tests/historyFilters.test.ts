// 79-history-filter-api：列表的搜尋、篩選、排序與游標分頁，「最近刪除」與最長距離
// （spec api-endpoints「Activity list endpoints search, filter and sort with stable cursor pages」、
// 「The max distance endpoint returns the user's longest record distance」、
// 「The recently deleted endpoint supports the list conditions and remaining days」；
// spec data-schema「List and batch database functions keep access limited to the owner」）。
import { afterAll, describe, expect, it } from 'vitest';

import type { ActivityType, Mood } from '../../src/types/enums.ts';
import { callApi } from './helpers/api.ts';
import { insertProfile, insertRecord, type RecordOptions } from './helpers/fixtures.ts';
import {
  createAdminClient,
  createAnonClient,
  createTestUser,
  type TestUser,
} from './helpers/testUser.ts';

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
  type: ActivityType;
  title: string;
  mood: Mood | null;
  hidden: boolean;
  kcal: number;
  startedAt: number;
  distanceM: number | null;
  remainingDays?: number;
}

interface ListPage {
  items: ListItem[];
  nextCursor: string | null;
}

interface Extra {
  title?: string;
  mood?: Mood | null;
  kcal?: number;
  hidden?: boolean;
  /** 刪除時間（epoch 毫秒） */
  deletedAt?: number;
  tags?: string[];
}

/** 建立一筆紀錄，再以 service role 直接設定標題、心情、熱量、隱藏、刪除與標籤 */
async function record(user: TestUser, options: RecordOptions, extra: Extra = {}): Promise<string> {
  const id = await insertRecord(user.id, options);
  const update: Record<string, unknown> = {};
  if (extra.title !== undefined) update.title = extra.title;
  if (extra.mood !== undefined) update.mood = extra.mood;
  if (extra.kcal !== undefined) update.kcal = extra.kcal;
  if (extra.hidden !== undefined) update.hidden = extra.hidden;
  if (extra.deletedAt !== undefined) update.deleted_at = new Date(extra.deletedAt).toISOString();
  if (Object.keys(update).length > 0) {
    const { error } = await admin.from('activities').update(update).eq('id', id);
    if (error) throw error;
  }
  for (const name of extra.tags ?? []) {
    const found = await admin
      .from('tags')
      .select('id')
      .eq('user_id', user.id)
      .eq('name', name)
      .maybeSingle();
    if (found.error) throw found.error;
    let tagId = found.data?.id as string | undefined;
    if (!tagId) {
      const created = await admin
        .from('tags')
        .insert({ user_id: user.id, name })
        .select('id')
        .single();
      if (created.error) throw created.error;
      tagId = created.data.id as string;
    }
    const { error } = await admin
      .from('activity_tags')
      .insert({ activity_id: id, tag_id: tagId, user_id: user.id });
    if (error) throw error;
  }
  return id;
}

async function list(user: TestUser, query: string, path = '/activities'): Promise<ListPage> {
  const response = await callApi<ListPage>(`GET ${path}?${query}`, { user });
  expect(response.status).toBe(200);
  return response.body;
}

const ids = (page: ListPage) => page.items.map((item) => item.id);

describe('GET /activities conditions', () => {
  it('AC-HIST-09 adding types widens the result and all three types equal no filter', async () => {
    const user = await newUser();
    const run = await record(user, { localDate: '2026-11-01', type: 'run' });
    const walk = await record(user, { localDate: '2026-11-02', type: 'walk' });
    const ride = await record(user, { localDate: '2026-11-03', type: 'ride' });

    expect(ids(await list(user, 'types=run'))).toEqual([run]);
    expect(ids(await list(user, 'types=run,walk'))).toEqual([walk, run]);
    const all = await list(user, 'types=run,walk,ride');
    expect(ids(all)).toEqual([ride, walk, run]);
    expect(ids(all)).toEqual(ids(await list(user, '')));
  });

  it('AC-HIST-10 the date range includes both days by local start date', async () => {
    const user = await newUser();
    // 開始時間為當地日期 10:00 加上 startOffsetMin（台北時間）
    await record(user, { localDate: '2026-12-01', startOffsetMin: 13 * 60 + 30 }); // 12/1 23:30
    const early = await record(user, { localDate: '2026-12-02', startOffsetMin: -(9 * 60 + 50) }); // 12/2 00:10
    const late = await record(user, { localDate: '2026-12-03', startOffsetMin: 13 * 60 + 50 }); // 12/3 23:50
    await record(user, { localDate: '2026-12-04', startOffsetMin: -10 * 60 }); // 12/4 00:00

    const page = await list(user, 'fromDate=2026-12-02&toDate=2026-12-03');
    expect(ids(page)).toEqual([late, early]);
  });

  it('AC-HIST-11 a keyword matches titles and tags, and a leading # matches only tags', async () => {
    const user = await newUser();
    const morning = await record(user, { localDate: '2026-11-01' }, { title: '晨間慢跑' });
    const dusk = await record(
      user,
      { localDate: '2026-11-02' },
      { title: '黃昏的跑步', tags: ['晨跑'] },
    );
    await record(user, { localDate: '2026-11-03', type: 'walk' }, { title: '白天的健走' });

    expect(ids(await list(user, `keyword=${encodeURIComponent('晨')}`)).toSorted()).toEqual(
      [morning, dusk].toSorted(),
    );
    expect(ids(await list(user, `keyword=${encodeURIComponent('#晨')}`))).toEqual([dusk]);
    // 前後空白忽略；只有空白視為不搜尋
    expect(ids(await list(user, `keyword=${encodeURIComponent('  #晨 ')}`))).toEqual([dusk]);
    expect(await list(user, `keyword=${encodeURIComponent('   ')}`)).toHaveProperty(
      'items.length',
      3,
    );
  });

  it('matches keywords case-insensitively and treats % and _ literally', async () => {
    const user = await newUser();
    const upper = await record(user, { localDate: '2026-11-01' }, { title: 'Morning RUN' });
    await record(user, { localDate: '2026-11-02' }, { title: '100 percent' });

    expect(ids(await list(user, 'keyword=run'))).toEqual([upper]);
    expect(ids(await list(user, `keyword=${encodeURIComponent('%')}`))).toEqual([]);
    expect(ids(await list(user, `keyword=${encodeURIComponent('_')}`))).toEqual([]);
  });

  it('AC-HIST-12 moods are combined with any-match and records without a mood are excluded', async () => {
    const user = await newUser();
    const happy = await record(user, { localDate: '2026-11-01' }, { mood: 'happy' });
    const sad = await record(user, { localDate: '2026-11-02' }, { mood: 'sad' });
    await record(user, { localDate: '2026-11-03' }, { mood: null });

    expect(ids(await list(user, 'moods=happy'))).toEqual([happy]);
    expect(ids(await list(user, 'moods=happy,sad'))).toEqual([sad, happy]);
  });

  it('AC-HIST-13 a distance range is inclusive and excludes records without a distance', async () => {
    const user = await newUser();
    const km3 = await record(user, { localDate: '2026-11-01', distanceM: 3000 });
    const km5 = await record(user, { localDate: '2026-11-02', distanceM: 5000 });
    await record(user, { localDate: '2026-11-03', distanceM: 8000 });
    await record(user, { localDate: '2026-11-04', distanceM: null });

    expect(ids(await list(user, 'minDistanceM=3000&maxDistanceM=5000'))).toEqual([km5, km3]);
    expect((await list(user, '')).items).toHaveLength(4);
  });

  it('AC-HIST-15 sorting by distance ascending pages without duplicates and puts missing distances last', async () => {
    const user = await newUser();
    const noDistance = await record(user, { localDate: '2026-10-01', distanceM: null });
    // 24 筆有距離，其中幾筆同距離，測同值依開始時間新到舊
    for (let day = 0; day < 24; day += 1) {
      const date = new Date(Date.UTC(2026, 9, 2 + day)).toISOString().slice(0, 10);
      await record(user, { localDate: date, distanceM: 1000 + (day % 8) * 500 });
    }

    const first = await list(user, 'sort=distanceAsc');
    expect(first.items).toHaveLength(20);
    expect(first.nextCursor).not.toBeNull();
    const second = await list(
      user,
      `sort=distanceAsc&cursor=${encodeURIComponent(first.nextCursor!)}`,
    );
    expect(second.items).toHaveLength(5);
    expect(second.nextCursor).toBeNull();

    const all = [...first.items, ...second.items];
    expect(new Set(all.map((item) => item.id)).size).toBe(25);
    expect(all.at(-1)!.id).toBe(noDistance);
    const withDistance = all.slice(0, -1);
    for (let i = 1; i < withDistance.length; i += 1) {
      const [prev, next] = [withDistance[i - 1]!, withDistance[i]!];
      expect(prev.distanceM!).toBeLessThanOrEqual(next.distanceM!);
      if (prev.distanceM === next.distanceM) {
        expect(prev.startedAt).toBeGreaterThan(next.startedAt);
      }
    }
  });

  it('sorts by start time oldest first and by kcal ascending across pages', async () => {
    const user = await newUser();
    for (let day = 0; day < 5; day += 1) {
      await record(user, { localDate: `2026-10-0${day + 1}` }, { kcal: 100 + (day % 2) * 50 });
    }
    const oldest = await list(user, 'sort=startAsc&limit=2');
    const rest = await list(
      user,
      `sort=startAsc&limit=10&cursor=${encodeURIComponent(oldest.nextCursor!)}`,
    );
    const starts = [...oldest.items, ...rest.items].map((item) => item.startedAt);
    expect(starts).toEqual(starts.toSorted((a, b) => a - b));
    expect(starts).toHaveLength(5);

    const kcal = await list(user, 'sort=kcalAsc&limit=3');
    const kcalRest = await list(
      user,
      `sort=kcalAsc&limit=3&cursor=${encodeURIComponent(kcal.nextCursor!)}`,
    );
    const values = [...kcal.items, ...kcalRest.items].map((item) => item.kcal);
    expect(values).toEqual([100, 100, 100, 150, 150]);
  });

  it('AC-HIST-16 combined filters and sort return only matching records in order', async () => {
    const user = await newUser();
    const low = await record(
      user,
      { localDate: '2026-11-01', type: 'run' },
      { mood: 'happy', kcal: 200 },
    );
    const high = await record(
      user,
      { localDate: '2026-11-02', type: 'run' },
      { mood: 'happy', kcal: 400 },
    );
    await record(user, { localDate: '2026-11-03', type: 'run' }, { mood: 'sad', kcal: 500 });
    await record(user, { localDate: '2026-11-04', type: 'walk' }, { mood: 'happy', kcal: 600 });

    expect(ids(await list(user, 'types=run&moods=happy&sort=kcalDesc'))).toEqual([high, low]);
  });

  it('rejects a cursor from another sort and invalid parameters', async () => {
    const user = await newUser();
    for (let day = 1; day <= 3; day += 1) await record(user, { localDate: `2026-10-0${day}` });
    const page = await list(user, 'limit=1');

    const mismatch = await callApi(
      `GET /activities?sort=kcalDesc&cursor=${encodeURIComponent(page.nextCursor!)}`,
      { user },
    );
    expect(mismatch.status).toBe(400);
    expect((await callApi('GET /activities?cursor=abc', { user })).status).toBe(400);
    expect((await callApi('GET /activities?types=swim', { user })).status).toBe(400);
    expect((await callApi('GET /activities?sort=title', { user })).status).toBe(400);
  });

  it("list_activities returns only the caller's records", async () => {
    const owner = await newUser();
    const other = await newUser();
    const own = await record(owner, { localDate: '2026-11-01' });
    await record(other, { localDate: '2026-11-01' });

    const { data, error } = await owner.client.rpc('list_activities', {});
    expect(error).toBeNull();
    expect((data as { id: string }[]).map((row) => row.id)).toEqual([own]);
    // 未登入（anon）不能執行
    const anon = await createAnonClient().rpc('list_activities', {});
    expect(anon.error).not.toBeNull();
  });
});

describe('GET /activities/max-distance', () => {
  it('AC-HIST-14 the longest distance includes hidden records and excludes deleted ones', async () => {
    const user = await newUser();
    await record(user, { localDate: '2026-11-01', distanceM: 5000 });
    await record(user, { localDate: '2026-11-02', distanceM: 12_340 }, { hidden: true });
    await record(user, { localDate: '2026-11-03', distanceM: 20_000 }, { deletedAt: Date.now() });

    const response = await callApi<{ maxDistanceM: number }>('GET /activities/max-distance', {
      user,
    });
    expect(response.status).toBe(200);
    expect(response.body.maxDistanceM).toBe(12_340);

    const empty = await newUser();
    const none = await callApi<{ maxDistanceM: number }>('GET /activities/max-distance', {
      user: empty,
    });
    expect(none.body.maxDistanceM).toBe(0);
  });
});

describe('GET /activities/deleted', () => {
  it('AC-EDIT-17 filtering recently deleted by run returns only deleted runs', async () => {
    const user = await newUser();
    const deletedRun = await record(
      user,
      { localDate: '2026-11-01', type: 'run', distanceM: 5000 },
      { deletedAt: Date.now() - 86_400_000 },
    );
    await record(user, { localDate: '2026-11-02', type: 'walk' }, { deletedAt: Date.now() });
    await record(user, { localDate: '2026-11-03', type: 'run', distanceM: 8000 });

    const page = await list(user, 'types=run&sort=distanceDesc', '/activities/deleted');
    expect(ids(page)).toEqual([deletedRun]);
    expect(page.items[0]!.remainingDays).toBe(29);
    expect(page.nextCursor).toBeNull();
  });

  it('AC-EDIT-07 records deleted 30 days ago or more are not listed', async () => {
    const user = await newUser();
    await record(
      user,
      { localDate: '2026-11-01' },
      { deletedAt: Date.now() - 30 * 86_400_000 - 60_000 },
    );
    const recent = await record(user, { localDate: '2026-11-02' }, { deletedAt: Date.now() });

    const page = await list(user, '', '/activities/deleted');
    expect(ids(page)).toEqual([recent]);
    expect(page.items[0]!.remainingDays).toBe(30);
  });
});
