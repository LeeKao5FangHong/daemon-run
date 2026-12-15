import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/apiError';
import type { ActivityDetailResponse, ActivitySummary } from '@/types/api/activities';

import { httpActivityApi as api } from './api.http';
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

describe('httpActivityApi 列表與標籤', () => {
  it('AC-HIST-02、AC-HIST-03、AC-HIST-05 只送 API 已支援的類型、顯示已隱藏、標籤與游標', async () => {
    const calls = serve({
      'GET /activities': { body: { items: [summary({ hidden: true })], nextCursor: 'next' } },
    });

    const page = await api.getActivities({
      ...LIST_PARAMS,
      types: ['run'],
      includeHidden: true,
      tagIds: [TAG_MORNING, TAG_INTERVAL],
      cursor: 'abc',
    });

    const query = new URL(calls[0].url, 'http://localhost').searchParams;
    expect(Object.fromEntries(query)).toEqual({
      type: 'run',
      includeHidden: 'true',
      tagIds: `${TAG_MORNING},${TAG_INTERVAL}`,
      cursor: 'abc',
    });
    expect(page).toMatchObject({ items: [{ id: ID, isHidden: true }], nextCursor: 'next' });
  });

  it('最近刪除的項目帶剩餘天數', async () => {
    serve({
      'GET /activities/deleted': {
        body: {
          items: [{ ...summary(), deletedAt: STARTED_AT, remainingDays: 12 }],
          nextCursor: null,
        },
      },
    });

    const page = await api.getActivities({ ...LIST_PARAMS, deleted: true });

    expect(page).toMatchObject({ items: [{ id: ID, remainingDays: 12 }], nextCursor: null });
  });

  it('標籤清單取自 GET /tags', async () => {
    serve({ 'GET /tags': { body: { items: [{ id: TAG_MORNING, name: '晨跑' }] } } });

    expect(await api.getTags()).toEqual([{ id: TAG_MORNING, name: '晨跑' }]);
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
