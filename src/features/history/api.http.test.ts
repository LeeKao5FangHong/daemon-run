import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/apiError';
import type { ActivityDetailResponse, ActivitySummary } from '@/types/api/activities';

import { httpActivityApi as api, toActivitySummary } from './api.http';
import type { GetActivitiesParams, NewActivity } from './types';

const ID = '11111111-1111-4111-8111-111111111111';
const TAG_MORNING = '22222222-2222-4222-8222-222222222222';
const TAG_INTERVAL = '33333333-3333-4333-8333-333333333333';
const EDIT_ID = '44444444-4444-4444-8444-444444444444';
const SNAPSHOT_ID = '55555555-5555-4555-8555-555555555555';
const STARTED_AT = Date.parse('2026-12-09T10:00:00Z');

type Call = { method: string; url: string; body: unknown; form?: FormData };
type Reply = { status?: number; body?: unknown };
type Handler = (call: Call) => Reply;

/** 依「方法 路徑」回應的假 fetch；記下每一次請求 */
function serve(routes: Record<string, Reply | Handler>) {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      const call = {
        method: init.method ?? 'GET',
        url,
        body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
        form: init.body instanceof FormData ? init.body : undefined,
      };
      calls.push(call);
      const path = url.replace('/api/v1', '').split('?')[0];
      const route = routes[`${call.method} ${path}`];
      if (!route)
        return new Response(JSON.stringify({ error: { code: 'not_found' } }), { status: 404 });
      const { status = 200, body } = typeof route === 'function' ? route(call) : route;
      return status === 204
        ? new Response(null, { status })
        : new Response(JSON.stringify(body), { status });
    }),
  );
  return calls;
}

function summary(overrides: Partial<ActivitySummary> = {}): ActivitySummary {
  return {
    id: ID,
    version: 2,
    type: 'run',
    source: 'manual',
    startedAt: STARTED_AT,
    endedAt: STARTED_AT + 1_800_000,
    localDate: '2026-12-09',
    elapsedSec: 1800,
    movingSec: 1800,
    distanceM: 5000,
    ascentM: null,
    avgSpeedMps: 2.78,
    kcal: 294,
    hasTrack: false,
    hidden: false,
    editedAt: null,
    note: null,
    title: '黃昏的跑步',
    mood: 'happy',
    ...overrides,
  };
}

function detail(overrides: Partial<ActivityDetailResponse> = {}): ActivityDetailResponse {
  return {
    activity: {
      ...summary(),
      timezone: 'Asia/Taipei',
      descentM: null,
      maxSpeedMps: null,
      tags: [{ id: TAG_MORNING, name: '晨跑' }],
    },
    snapshot: {
      id: SNAPSHOT_ID,
      reason: 'edit',
      computedAt: STARTED_AT + 3_600_000,
      weightKgUsed: 60,
      kcal: 294,
      kcalByMet: { '9.8': 30 },
      kcalBreakdown: [{ minKmh: 9, maxKmh: 12, met: 9.8, durationSec: 1800, kcal: 294 }],
      intensityMinutes: {},
    },
    segments: [
      {
        idx: 0,
        startT: STARTED_AT,
        endT: STARTED_AT + 60_000,
        durationSec: 60,
        distanceM: 160,
        ascentM: 0,
        avgSpeedMps: 2.7,
        status: 'counted',
      },
    ],
    edits: [
      {
        id: EDIT_ID,
        editedAt: STARTED_AT + 3_600_000,
        changes: [{ field: 'type', before: 'walk', after: 'run' }],
      },
    ],
    ...overrides,
  };
}

function newActivity(overrides: Partial<NewActivity> = {}): NewActivity {
  return {
    title: '黃昏的跑步',
    type: 'run',
    startedAt: STARTED_AT,
    endedAt: STARTED_AT + 1_800_000,
    distanceM: 5000,
    source: 'manual',
    note: null,
    tagNames: [],
    mood: null,
    ...overrides,
  };
}

const LIST_PARAMS: GetActivitiesParams = {
  keyword: '',
  types: [],
  tagIds: [],
  moods: [],
  includeHidden: false,
  minDistanceM: null,
  maxDistanceM: null,
  fromDay: null,
  toDay: null,
  sort: 'default',
  cursor: null,
};

const CHANGED = { activityId: ID, version: 3, kcal: null, badges: [] };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('httpActivityApi 建立紀錄', () => {
  it('AC-REC-01 送出 elapsedSec 1800、distanceM 5000 並回傳建立結果', async () => {
    const calls = serve({
      'POST /activities/manual': {
        body: {
          activityId: ID,
          version: 1,
          kcal: 294,
          brokenRecords: ['longestDistance'],
          badges: [],
        },
      },
    });

    const created = await api.createActivity(newActivity());

    expect(created).toEqual({
      activityId: ID,
      kcal: 294,
      brokenRecords: ['longestDistance'],
      badges: [],
      // 回應沒有 coins（舊版後端）時當成沒有獲得荷包蛋
      coins: { items: [], isTooOld: false },
    });
    expect(calls).toHaveLength(1);
    expect(calls[0].body).toMatchObject({
      type: 'run',
      startedAt: STARTED_AT,
      elapsedSec: 1800,
      distanceM: 5000,
      title: '黃昏的跑步',
      tagIds: [],
    });
  });

  it('AC-REC-03 GPX 匯入以 multipart 上傳原檔與運動類型', async () => {
    const calls = serve({
      'POST /activities/import-gpx': {
        body: { activityId: ID, version: 1, kcal: 200, brokenRecords: [], badges: [] },
      },
    });
    const file = new File(['<gpx/>'], 'run.gpx');

    const created = await api.createActivity(
      newActivity({ source: 'gpx', file, confirmDuplicate: true }),
    );

    expect(created.activityId).toBe(ID);
    const form = calls[0].form;
    expect(form?.get('file')).toBeInstanceOf(File);
    expect(form?.get('type')).toBe('run');
    expect(form?.get('confirmDuplicate')).toBe('true');
  });

  it('AC-REC-02 未滿 10 分鐘時丟出 duration_too_short', async () => {
    serve({
      'POST /activities/manual': { status: 422, body: { error: { code: 'duration_too_short' } } },
    });

    await expect(
      api.createActivity(newActivity({ endedAt: STARTED_AT + 480_000 })),
    ).rejects.toMatchObject({ status: 422, code: 'duration_too_short' });
  });

  it('AC-REC-14 既有的標籤名稱沿用 API 回傳的 id，新名稱建立新標籤', async () => {
    const calls = serve({
      'POST /tags': ({ body }) =>
        (body as { name: string }).name === '晨跑'
          ? { status: 200, body: { id: TAG_MORNING, name: '晨跑' } }
          : { status: 201, body: { id: TAG_INTERVAL, name: '間歇' } },
      'POST /activities/manual': {
        body: { activityId: ID, version: 1, kcal: 294, brokenRecords: [], badges: [] },
      },
    });

    await api.createActivity(newActivity({ tagNames: ['晨跑', '間歇'] }));

    expect(calls.filter((call) => call.url === '/api/v1/tags').map((call) => call.body)).toEqual([
      { name: '晨跑' },
      { name: '間歇' },
    ]);
    expect(calls.at(-1)?.body).toMatchObject({ tagIds: [TAG_MORNING, TAG_INTERVAL] });
  });

  it('非手動紀錄不送到手動輸入端點', async () => {
    const calls = serve({});

    await expect(api.createActivity(newActivity({ source: 'gpx' }))).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});

describe('httpActivityApi 紀錄詳情', () => {
  it('AC-DTL-01 詳情的數值與 API 相同，欄位轉成前端名稱', async () => {
    serve({ [`GET /activities/${ID}`]: { body: detail() } });

    const result = await api.getActivity(ID);

    expect(result).toMatchObject({
      id: ID,
      version: 2,
      kcal: 294,
      distanceM: 5000,
      startedAt: STARTED_AT,
      endedAt: STARTED_AT + 1_800_000,
      movingSec: 1800,
      isHidden: false,
      weightKg: 60,
      route: null,
      source: 'manual',
      segments: [{ idx: 0, startAt: STARTED_AT, endAt: STARTED_AT + 60_000, status: 'counted' }],
    });
  });

  it('AC-DTL-01 熱量明細每列有速度範圍、時長、MET，小計加總等於熱量', async () => {
    const kcalBreakdown = [
      { minKmh: 0, maxKmh: 9, met: 8, durationSec: 600, kcal: 80 },
      { minKmh: 9, maxKmh: 12, met: 9.8, durationSec: 1200, kcal: 196 },
    ];
    const body = detail();
    serve({
      [`GET /activities/${ID}`]: {
        body: {
          ...body,
          activity: { ...body.activity, kcal: 276 },
          snapshot: { ...body.snapshot!, kcal: 276, kcalBreakdown },
        },
      },
    });

    const result = await api.getActivity(ID);

    expect(result.kcalBreakdown).toEqual(kcalBreakdown);
    expect(result.kcalBreakdown.reduce((sum, row) => sum + row.kcal, 0)).toBe(result.kcal);
  });

  it('AC-DTL-03 編修紀錄依 API 的新到舊順序，含類型的改前與改後', async () => {
    serve({ [`GET /activities/${ID}`]: { body: detail() } });

    const { edits } = await api.getActivity(ID);

    expect(edits).toEqual([
      {
        id: EDIT_ID,
        editedAt: STARTED_AT + 3_600_000,
        changes: [{ field: 'type', before: 'walk', after: 'run' }],
      },
    ]);
  });

  it('AC-HIST-06 列表項目有標題與心情但沒有標籤，詳情有 tagNames', async () => {
    serve({
      'GET /activities': { body: { items: [summary()], nextCursor: null } },
      [`GET /activities/${ID}`]: { body: detail() },
    });

    const { items } = await api.getActivities(LIST_PARAMS);
    const result = await api.getActivity(ID);

    expect(items[0]).toMatchObject({ title: '黃昏的跑步', mood: 'happy' });
    expect(items[0]).not.toHaveProperty('tagNames');
    expect(result).toMatchObject({ title: '黃昏的跑步', mood: 'happy', tagNames: ['晨跑'] });
  });

  it('AC-DTL-04 他人或不存在的紀錄丟出 404 not_found', async () => {
    serve({ [`GET /activities/${ID}`]: { status: 404, body: { error: { code: 'not_found' } } } });

    await expect(api.getActivity(ID)).rejects.toMatchObject({ status: 404, code: 'not_found' });
  });

  it('沒有結束時間時以開始時間加時長補上', async () => {
    serve({
      [`GET /activities/${ID}`]: {
        body: detail({ activity: { ...detail().activity, endedAt: null } }),
      },
    });

    const result = await api.getActivity(ID);

    expect(result.endedAt).toBe(STARTED_AT + 1_800_000);
  });
});

describe('httpActivityApi 編修', () => {
  it('AC-EDIT-01 改類型時送出 version 與 changes.type', async () => {
    const calls = serve({ [`PATCH /activities/${ID}`]: { body: CHANGED } });

    await api.updateActivity(ID, newActivity({ type: 'run' }), 2);

    expect(calls[0]).toMatchObject({
      method: 'PATCH',
      body: { version: 2, changes: { type: 'run', elapsedSec: 1800, distanceM: 5000 } },
    });
  });

  it.each(['web_gps', 'gpx'] as const)(
    'AC-EDIT-02 %s 紀錄不送時間、時長、距離、爬升',
    async (source) => {
      const calls = serve({ [`PATCH /activities/${ID}`]: { body: CHANGED } });

      await api.updateActivity(ID, newActivity({ source, ascentM: 30 }), 2);

      const { changes } = calls[0].body as { changes: Record<string, unknown> };
      expect(Object.keys(changes).toSorted()).toEqual(['mood', 'note', 'tagIds', 'title', 'type']);
    },
  );

  it('AC-EDIT-08 版本過期時丟出 409 conflict', async () => {
    serve({ [`PATCH /activities/${ID}`]: { status: 409, body: { error: { code: 'conflict' } } } });

    const request = api.updateActivity(ID, newActivity(), 1);

    await expect(request).rejects.toBeInstanceOf(ApiError);
    await expect(request).rejects.toMatchObject({ status: 409, code: 'conflict' });
  });

  it('AC-EDIT-05 隱藏與取消隱藏送到對應端點並帶版本', async () => {
    const calls = serve({
      [`POST /activities/${ID}/hide`]: { body: CHANGED },
      [`POST /activities/${ID}/unhide`]: { body: CHANGED },
    });

    await api.setHidden(ID, true, 2);
    await api.setHidden(ID, false, 3);

    expect(calls.map(({ url, body }) => [url, body])).toEqual([
      [`/api/v1/activities/${ID}/hide`, { version: 2 }],
      [`/api/v1/activities/${ID}/unhide`, { version: 3 }],
    ]);
  });

  it('AC-EDIT-10 刪除標籤送出 DELETE /tags/{id}', async () => {
    const calls = serve({ [`DELETE /tags/${TAG_MORNING}`]: { status: 204 } });

    await api.deleteTag(TAG_MORNING);

    expect(calls).toEqual([
      { method: 'DELETE', url: `/api/v1/tags/${TAG_MORNING}`, body: undefined },
    ]);
  });
});

const ID_2 = '66666666-6666-4666-8666-666666666666';

/** 請求網址的查詢參數 */
function queryOf({ url }: Call) {
  return Object.fromEntries(new URL(url, 'http://localhost').searchParams);
}

describe('httpActivityApi 列表與標籤', () => {
  it('AC-HIST-01 第一頁 20 筆帶 nextCursor，第二頁以游標取得其餘 5 筆', async () => {
    const items = Array.from({ length: 25 }, (_, i) =>
      summary({ id: `${String(i).padStart(8, '0')}-1111-4111-8111-111111111111` }),
    );
    const calls = serve({
      'GET /activities': (call) =>
        queryOf(call).cursor === 'c20'
          ? { body: { items: items.slice(20), nextCursor: null } }
          : { body: { items: items.slice(0, 20), nextCursor: 'c20' } },
    });

    const first = await api.getActivities(LIST_PARAMS);
    const second = await api.getActivities({ ...LIST_PARAMS, cursor: first.nextCursor });

    expect(first.items).toHaveLength(20);
    expect(first.nextCursor).toBe('c20');
    expect(second.items).toHaveLength(5);
    expect(second.nextCursor).toBeNull();
    expect(queryOf(calls[0])).toEqual({});
    expect(queryOf(calls[1])).toEqual({ cursor: 'c20' });
  });

  it('AC-HIST-02 篩選跑步時送出 types=run', async () => {
    const calls = serve({ 'GET /activities': { body: { items: [], nextCursor: null } } });

    await api.getActivities({ ...LIST_PARAMS, types: ['run'] });

    expect(queryOf(calls[0])).toEqual({ types: 'run' });
  });

  it('搜尋「#標籤 #標籤」：先查標籤清單，換成標籤 id（符合任一個）送出，不送關鍵字', async () => {
    const calls = serve({
      'GET /tags': {
        body: {
          items: [
            { id: TAG_MORNING, name: '河濱公園' },
            { id: '33333333-3333-4333-8333-333333333333', name: '通勤' },
            { id: '44444444-4444-4444-8444-444444444444', name: '跑步' },
          ],
        },
      },
      'GET /activities': { body: { items: [], nextCursor: null } },
    });

    await api.getActivities({ ...LIST_PARAMS, keyword: '#河濱公園  #通勤' });

    const list = calls.find((call) => call.url.startsWith('/api/v1/activities'))!;
    expect(queryOf(list)).toEqual({
      tagIds: `${TAG_MORNING},33333333-3333-4333-8333-333333333333`,
    });
  });

  it('搜尋「#標籤 關鍵字」：標籤換成 id，後面的關鍵字照樣送出', async () => {
    const calls = serve({
      'GET /tags': { body: { items: [{ id: TAG_MORNING, name: '河濱公園' }] } },
      'GET /activities': { body: { items: [], nextCursor: null } },
    });

    await api.getActivities({ ...LIST_PARAMS, keyword: '#河濱公園 晨跑 加速' });

    const list = calls.find((call) => call.url.startsWith('/api/v1/activities'))!;
    expect(queryOf(list)).toEqual({ tagIds: TAG_MORNING, keyword: '晨跑 加速' });
  });

  it('搜尋兩個標籤但都沒有這個名稱：送出不會符合任何紀錄的標籤 id', async () => {
    const calls = serve({
      'GET /tags': { body: { items: [{ id: TAG_MORNING, name: '河濱公園' }] } },
      'GET /activities': { body: { items: [], nextCursor: null } },
    });

    await api.getActivities({ ...LIST_PARAMS, keyword: '#甲 #乙' });

    const list = calls.find((call) => call.url.startsWith('/api/v1/activities'))!;
    expect(queryOf(list)).toEqual({ tagIds: '00000000-0000-4000-8000-000000000000' });
  });

  it('只有一個標籤或一般關鍵字：照原樣送出，不查標籤清單', async () => {
    const calls = serve({ 'GET /activities': { body: { items: [], nextCursor: null } } });

    await api.getActivities({ ...LIST_PARAMS, keyword: '#河濱公園' });
    await api.getActivities({ ...LIST_PARAMS, keyword: '晨跑 河濱' });

    expect(queryOf(calls[0])).toEqual({ keyword: '#河濱公園' });
    expect(queryOf(calls[1])).toEqual({ keyword: '晨跑 河濱' });
    expect(calls.some((call) => call.url === '/api/v1/tags')).toBe(false);
  });

  it('AC-HIST-09 多選類型以逗號送出 types', async () => {
    const calls = serve({ 'GET /activities': { body: { items: [], nextCursor: null } } });

    await api.getActivities({ ...LIST_PARAMS, types: ['run', 'walk'] });

    expect(queryOf(calls[0])).toEqual({ types: 'run,walk' });
  });

  it('AC-HIST-03 打開顯示已隱藏時送出 includeHidden=true，項目標示為隱藏', async () => {
    const calls = serve({
      'GET /activities': { body: { items: [summary({ hidden: true })], nextCursor: null } },
    });

    const page = await api.getActivities({ ...LIST_PARAMS, includeHidden: true });

    expect(queryOf(calls[0])).toEqual({ includeHidden: 'true' });
    expect(page.items).toMatchObject([{ id: ID, isHidden: true }]);
  });

  it('AC-HIST-05 多選標籤以逗號送出 tagIds', async () => {
    const calls = serve({ 'GET /activities': { body: { items: [], nextCursor: null } } });

    await api.getActivities({ ...LIST_PARAMS, tagIds: [TAG_MORNING, TAG_INTERVAL] });

    expect(queryOf(calls[0])).toEqual({ tagIds: `${TAG_MORNING},${TAG_INTERVAL}` });
  });

  it('AC-HIST-10 日期區間以台灣時間的日期送出 fromDate、toDate', async () => {
    const calls = serve({ 'GET /activities': { body: { items: [], nextCursor: null } } });

    await api.getActivities({
      ...LIST_PARAMS,
      fromDay: Date.parse('2026-12-02T00:00:00+08:00'),
      toDay: Date.parse('2026-12-03T00:00:00+08:00'),
    });

    expect(queryOf(calls[0])).toEqual({ fromDate: '2026-12-02', toDate: '2026-12-03' });
  });

  it('AC-HIST-11 關鍵字去掉前後空白後送出，# 開頭照原樣交給 API', async () => {
    const calls = serve({ 'GET /activities': { body: { items: [], nextCursor: null } } });

    await api.getActivities({ ...LIST_PARAMS, keyword: ' 晨 ' });
    await api.getActivities({ ...LIST_PARAMS, keyword: '#晨' });
    await api.getActivities({ ...LIST_PARAMS, keyword: '   ' });

    expect(calls.map(queryOf)).toEqual([{ keyword: '晨' }, { keyword: '#晨' }, {}]);
  });

  it('AC-HIST-12 多選心情以逗號送出 moods', async () => {
    const calls = serve({ 'GET /activities': { body: { items: [], nextCursor: null } } });

    await api.getActivities({ ...LIST_PARAMS, moods: ['happy', 'sad'] });

    expect(queryOf(calls[0])).toEqual({ moods: 'happy,sad' });
  });

  it('AC-HIST-13 距離區間以公尺送出 minDistanceM、maxDistanceM，不限時不送', async () => {
    const calls = serve({ 'GET /activities': { body: { items: [], nextCursor: null } } });

    await api.getActivities({ ...LIST_PARAMS, minDistanceM: 3000, maxDistanceM: 5000 });
    await api.getActivities(LIST_PARAMS);

    expect(calls.map(queryOf)).toEqual([{ minDistanceM: '3000', maxDistanceM: '5000' }, {}]);
  });

  it('AC-HIST-15 依距離升序時送出 sort，下一頁沿用同一個排序與游標', async () => {
    const calls = serve({ 'GET /activities': { body: { items: [], nextCursor: null } } });

    await api.getActivities({ ...LIST_PARAMS, sort: 'distanceAsc' });
    await api.getActivities({ ...LIST_PARAMS, sort: 'distanceAsc', cursor: 'c20' });

    expect(calls.map(queryOf)).toEqual([
      { sort: 'distanceAsc' },
      { sort: 'distanceAsc', cursor: 'c20' },
    ]);
  });

  it('AC-HIST-16 類型、心情與排序同時送出', async () => {
    const calls = serve({ 'GET /activities': { body: { items: [], nextCursor: null } } });

    await api.getActivities({ ...LIST_PARAMS, types: ['run'], moods: ['happy'], sort: 'kcalDesc' });

    expect(queryOf(calls[0])).toEqual({ types: 'run', moods: 'happy', sort: 'kcalDesc' });
  });

  it('AC-HIST-14 最長距離取自 GET /activities/max-distance，沒有紀錄時為 0', async () => {
    let maxDistanceM = 12_340;
    serve({ 'GET /activities/max-distance': () => ({ body: { maxDistanceM } }) });

    expect(await api.getMaxDistanceM()).toBe(12_340);
    maxDistanceM = 0;
    expect(await api.getMaxDistanceM()).toBe(0);
  });

  it('標籤清單取自 GET /tags', async () => {
    serve({ 'GET /tags': { body: { items: [{ id: TAG_MORNING, name: '晨跑' }] } } });

    expect(await api.getTags()).toEqual([{ id: TAG_MORNING, name: '晨跑' }]);
  });
});

describe('httpActivityApi 刪除與還原', () => {
  const DELETED = { ...summary(), deletedAt: STARTED_AT, remainingDays: 12 };

  it('AC-EDIT-06 刪除與還原送到批次端點、不帶版本號，最近刪除帶剩餘天數', async () => {
    const calls = serve({
      'POST /activities/batch-delete': { body: { activityIds: [ID] } },
      'GET /activities/deleted': { body: { items: [DELETED], nextCursor: null } },
      'POST /activities/batch-restore': { body: { activityIds: [ID] } },
    });

    await api.deleteActivities([ID]);
    const page = await api.getActivities({ ...LIST_PARAMS, deleted: true });
    await api.restoreActivities([ID]);

    expect(calls.map(({ method, url, body }) => [method, url, body])).toEqual([
      ['POST', '/api/v1/activities/batch-delete', { ids: [ID] }],
      ['GET', '/api/v1/activities/deleted', undefined],
      ['POST', '/api/v1/activities/batch-restore', { ids: [ID] }],
    ]);
    expect(page.items).toMatchObject([{ id: ID, remainingDays: 12 }]);
  });

  it('AC-EDIT-07 滿 30 天的紀錄還原時丟出 404 not_found', async () => {
    serve({
      'POST /activities/batch-restore': { status: 404, body: { error: { code: 'not_found' } } },
    });

    await expect(api.restoreActivities([ID])).rejects.toMatchObject({
      status: 404,
      code: 'not_found',
    });
  });

  it('AC-EDIT-13 選取 2 筆刪除時一次送出兩個 id', async () => {
    const calls = serve({ 'POST /activities/batch-delete': { body: { activityIds: [ID, ID_2] } } });

    await api.deleteActivities([ID, ID_2]);

    expect(calls.map(({ body }) => body)).toEqual([{ ids: [ID, ID_2] }]);
  });

  it('AC-EDIT-14 批次還原任一筆失敗時整批丟出 not_found', async () => {
    serve({
      'POST /activities/batch-restore': { status: 404, body: { error: { code: 'not_found' } } },
    });

    await expect(api.restoreActivities([ID, ID_2])).rejects.toBeInstanceOf(ApiError);
  });

  it('最近刪除帶同樣的條件、排序與游標，並傳回下一頁游標', async () => {
    const calls = serve({
      'GET /activities/deleted': { body: { items: [DELETED], nextCursor: 'd20' } },
    });

    const page = await api.getActivities({
      ...LIST_PARAMS,
      deleted: true,
      types: ['run'],
      sort: 'kcalAsc',
      cursor: 'd0',
    });

    expect(queryOf(calls[0])).toEqual({ types: 'run', sort: 'kcalAsc', cursor: 'd0' });
    expect(page.nextCursor).toBe('d20');
  });
});

describe('httpActivityApi 錯誤', () => {
  it('NFR-COM-08 網路失敗丟出 status 0 的 network', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );

    await expect(api.getActivity(ID)).rejects.toMatchObject({ status: 0, code: 'network' });
  });

  it('NFR-COM-08 回應缺少欄位時丟出 unknown，不交給畫面', async () => {
    const { kcal: _kcal, ...withoutKcal } = detail().activity;
    serve({ [`GET /activities/${ID}`]: { body: { ...detail(), activity: withoutKcal } } });

    await expect(api.getActivity(ID)).rejects.toMatchObject({ code: 'unknown' });
  });

  it('NFR-COM-08 詳情沒有快照時丟出 unknown', async () => {
    serve({ [`GET /activities/${ID}`]: { body: detail({ snapshot: null }) } });

    await expect(api.getActivity(ID)).rejects.toMatchObject({ code: 'unknown' });
  });
});

describe('toActivitySummary', () => {
  it('帶上移動時間與紀錄的當地日期（首頁計算今天與本週用，FR-HOME-02、05）', () => {
    const item = toActivitySummary(summary({ movingSec: 1290, localDate: '2026-12-18' }));
    expect(item).toMatchObject({ movingSec: 1290, localDate: '2026-12-18' });
  });
});
