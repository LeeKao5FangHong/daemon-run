// 紀錄的標題、心情、標籤（spec api-endpoints，64-align-member-api 任務 5.1、5.3–5.6）
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { defaultActivityTitle } from '../../src/types/api/activities.ts';
import { callApi } from './helpers/api.ts';
import { insertProfile } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
let user: TestUser;

beforeEach(async () => {
  user = await createTestUser();
  await insertProfile(user.id);
});

afterEach(async () => {
  await user?.cleanup();
});

// 台北時區的當地時間換成 epoch 毫秒
const taipei = (date: string, hhmm: string) => Date.parse(`${date}T${hhmm}:00+08:00`);

interface Created {
  activityId: string;
  version: number;
  kcal: number;
}

interface Tag {
  id: string;
  name: string;
}

async function createManual(body: Record<string, unknown>) {
  return callApi<Created>('POST /activities/manual', {
    user,
    body: { type: 'walk', startedAt: taipei('2026-12-01', '10:00'), elapsedSec: 1800, ...body },
  });
}

async function storedTitle(activityId: string): Promise<string> {
  const { data, error } = await admin
    .from('activities')
    .select('title')
    .eq('id', activityId)
    .single();
  if (error) throw error;
  return data.title;
}

async function createTag(name: string) {
  return callApi<Tag>('POST /tags', { user, body: { name } });
}

async function detail(activityId: string) {
  return callApi<{ activity: Record<string, unknown> & { tags: Tag[]; version: number } }>(
    `GET /activities/${activityId}`,
    { user },
  );
}

describe('default titles', () => {
  it('AC-REC-10 a run started at 18:00 gets the dusk title', async () => {
    const created = await createManual({ type: 'run', startedAt: taipei('2026-12-01', '18:00') });

    expect(created.status).toBe(200);
    expect(await storedTitle(created.body.activityId)).toBe('黃昏的跑步');
  });

  it('AC-REC-11 the period boundaries include the lower bound', async () => {
    const titles: string[] = [];
    for (const [day, hhmm] of [
      ['2026-12-01', '06:59'],
      ['2026-12-02', '07:00'],
      ['2026-12-03', '15:30'],
      ['2026-12-04', '19:00'],
    ]) {
      const created = await createManual({ startedAt: taipei(day!, hhmm!) });
      titles.push(await storedTitle(created.body.activityId));
    }

    expect(titles).toEqual(['夜晚的健走', '白天的健走', '黃昏的健走', '夜晚的健走']);
  });

  it('AC-REC-12 a title over 120 characters or a blank title is rejected', async () => {
    const before = await admin
      .from('activities')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id);

    const tooLong = await createManual({ title: '跑'.repeat(121) });
    const blank = await createManual({ title: '   ' });
    const exact = await createManual({ title: '跑'.repeat(120) });

    expect(tooLong).toMatchObject({ status: 400, body: { error: { code: 'invalid_request' } } });
    expect(blank).toMatchObject({ status: 400, body: { error: { code: 'invalid_request' } } });
    expect(exact.status).toBe(200);
    const after = await admin
      .from('activities')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id);
    expect(after.count).toBe((before.count ?? 0) + 1);
  });

  it('backfilled default titles match defaultActivityTitle', async () => {
    const cases: [string, 'walk' | 'run' | 'ride', string][] = [
      ['06:59', 'walk', 'Asia/Taipei'],
      ['07:00', 'run', 'Asia/Taipei'],
      ['15:30', 'ride', 'Asia/Taipei'],
      ['19:00', 'walk', 'Asia/Taipei'],
      ['18:30', 'ride', 'UTC'],
    ];
    for (const [hhmm, type, timezone] of cases) {
      const startedAt = taipei('2026-12-01', hhmm);
      const { data, error } = await admin.rpc('default_activity_title', {
        p_type: type,
        p_started_at: new Date(startedAt).toISOString(),
        p_timezone: timezone,
      });
      expect(error).toBeNull();
      expect(data).toBe(defaultActivityTitle(type, startedAt, timezone));
    }
  });
});

describe('tags', () => {
  it('AC-REC-13 searching finds an existing tag and a new name creates a tag', async () => {
    await createTag('晨跑');

    const search = await callApi<{ items: Tag[] }>('GET /tags?q=晨', { user });
    const created = await createTag('間歇');

    expect(search.body.items.map((tag) => tag.name)).toEqual(['晨跑']);
    expect(created).toMatchObject({ status: 201, body: { name: '間歇' } });
    const all = await callApi<{ items: Tag[] }>('GET /tags', { user });
    expect(all.body.items.map((tag) => tag.name).toSorted()).toEqual(['晨跑', '間歇'].toSorted());
  });

  it.each([
    ['晨跑', '晨跑', 'existing'],
    ['Run', ' run ', 'existing'],
    ['晨跑', '晨跑2', 'new'],
  ])(
    'AC-REC-14 creating an existing name returns the existing tag：%s / %s',
    async (existingName, sent, result) => {
      const existing = await createTag(existingName);

      const response = await createTag(sent);

      if (result === 'existing') {
        expect(response).toMatchObject({ status: 200, body: { id: existing.body.id } });
      } else {
        expect(response.status).toBe(201);
        expect(response.body.id).not.toBe(existing.body.id);
      }
      const { count } = await admin
        .from('tags')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id);
      expect(count).toBe(result === 'existing' ? 1 : 2);
    },
  );

  it('a tag name over 20 characters is rejected', async () => {
    const response = await createTag('標'.repeat(21));

    expect(response).toMatchObject({ status: 400, body: { error: { code: 'invalid_request' } } });
  });

  it('AC-EDIT-10 deleting a tag removes it from every record', async () => {
    const tag = (await createTag('晨跑')).body;
    const ids: string[] = [];
    for (const day of ['2026-12-01', '2026-12-02', '2026-12-03']) {
      const created = await createManual({ startedAt: taipei(day, '10:00'), tagIds: [tag.id] });
      ids.push(created.body.activityId);
    }

    const deleted = await callApi(`DELETE /tags/${tag.id}`, { user });

    expect(deleted.status).toBe(204);
    for (const id of ids) expect((await detail(id)).body.activity.tags).toEqual([]);
    const list = await callApi<{ items: { id: string }[] }>('GET /activities', { user });
    expect(list.body.items.map((item) => item.id).toSorted()).toEqual(ids.toSorted());
  });

  it("another user's tag cannot be added to a record", async () => {
    const other = await createTestUser();
    try {
      const { data } = await admin
        .from('tags')
        .insert({ user_id: other.id, name: '別人的' })
        .select('id')
        .single();

      const response = await createManual({ tagIds: [data!.id] });

      expect(response).toMatchObject({ status: 400, body: { error: { code: 'invalid_request' } } });
    } finally {
      await other.cleanup();
    }
  });
});

describe('editing title, mood and tags', () => {
  it('AC-EDIT-09 changing the mood keeps kcal and is logged', async () => {
    const created = await createManual({ mood: 'neutral' });
    const { count: snapshotsBefore } = await admin
      .from('effort_snapshots')
      .select('id', { count: 'exact', head: true })
      .eq('activity_id', created.body.activityId);

    const response = await callApi<{ kcal: number | null }>(
      `PATCH /activities/${created.body.activityId}`,
      { user, body: { version: created.body.version, changes: { mood: 'happy' } } },
    );

    expect(response.status).toBe(200);
    const read = await detail(created.body.activityId);
    expect(read.body.activity).toMatchObject({ mood: 'happy', kcal: created.body.kcal });
    const { count: snapshotsAfter } = await admin
      .from('effort_snapshots')
      .select('id', { count: 'exact', head: true })
      .eq('activity_id', created.body.activityId);
    expect(snapshotsAfter).toBe(snapshotsBefore);
    const { data: edits } = await admin
      .from('activity_edits')
      .select('changes')
      .eq('activity_id', created.body.activityId);
    expect(edits).toEqual([{ changes: [{ field: 'mood', before: 'neutral', after: 'happy' }] }]);
  });

  it('AC-EDIT-11 changing the type keeps the title', async () => {
    const created = await createManual({ type: 'walk', startedAt: taipei('2026-12-01', '10:00') });
    expect(await storedTitle(created.body.activityId)).toBe('白天的健走');

    const response = await callApi(`PATCH /activities/${created.body.activityId}`, {
      user,
      body: { version: created.body.version, changes: { type: 'run' } },
    });

    expect(response.status).toBe(200);
    expect(await storedTitle(created.body.activityId)).toBe('白天的健走');
  });

  it('AC-EDIT-12 a blank title is rejected and the title is kept', async () => {
    const created = await createManual({
      type: 'run',
      startedAt: taipei('2026-12-01', '18:00'),
      title: '晨間慢跑',
    });

    const response = await callApi(`PATCH /activities/${created.body.activityId}`, {
      user,
      body: { version: created.body.version, changes: { title: '' } },
    });

    expect(response).toMatchObject({ status: 400, body: { error: { code: 'invalid_request' } } });
    expect(await storedTitle(created.body.activityId)).toBe('晨間慢跑');
  });

  it('changing tags is logged with tag names and does not recompute', async () => {
    const morning = (await createTag('晨跑')).body;
    const interval = (await createTag('間歇')).body;
    const created = await createManual({ tagIds: [morning.id] });

    const response = await callApi<{ kcal: number | null }>(
      `PATCH /activities/${created.body.activityId}`,
      {
        user,
        body: { version: created.body.version, changes: { tagIds: [morning.id, interval.id] } },
      },
    );

    expect(response).toMatchObject({ status: 200, body: { kcal: null } });
    expect((await detail(created.body.activityId)).body.activity.tags).toEqual(
      [morning, interval].toSorted((a, b) => a.name.localeCompare(b.name)),
    );
    const { data: edits } = await admin
      .from('activity_edits')
      .select('changes')
      .eq('activity_id', created.body.activityId);
    expect(edits).toEqual([
      {
        changes: [
          {
            field: 'tags',
            before: ['晨跑'],
            after: ['晨跑', '間歇'].toSorted((a, b) => a.localeCompare(b)),
          },
        ],
      },
    ]);
  });
});

describe('list and detail', () => {
  it('AC-HIST-05 filtering by tags returns records with any selected tag', async () => {
    const morning = (await createTag('晨跑')).body;
    const interval = (await createTag('間歇')).body;
    const tagsByDay: [string, string[]][] = [
      ['2026-12-01', [morning.id]],
      ['2026-12-02', [morning.id]],
      ['2026-12-03', [interval.id]],
      ['2026-12-04', []],
      ['2026-12-05', []],
    ];
    for (const [day, tagIds] of tagsByDay) {
      await createManual({ startedAt: taipei(day, '10:00'), tagIds });
    }

    const one = await callApi<{ items: unknown[] }>(`GET /activities?tagIds=${morning.id}`, {
      user,
    });
    const both = await callApi<{ items: unknown[] }>(
      `GET /activities?tagIds=${morning.id},${interval.id}`,
      { user },
    );

    expect(one.body.items).toHaveLength(2);
    expect(both.body.items).toHaveLength(3);
  });

  it('AC-HIST-06 the list shows title and mood and the detail adds tags', async () => {
    const morning = (await createTag('晨跑')).body;
    const created = await createManual({
      type: 'run',
      startedAt: taipei('2026-12-01', '18:00'),
      mood: 'happy',
      tagIds: [morning.id],
    });

    const list = await callApi<{ items: Record<string, unknown>[] }>('GET /activities', { user });
    const read = await detail(created.body.activityId);

    const item = list.body.items.find((row) => row.id === created.body.activityId)!;
    expect(item).toMatchObject({ title: '黃昏的跑步', mood: 'happy' });
    expect(item).not.toHaveProperty('tags');
    expect(read.body.activity).toMatchObject({
      title: '黃昏的跑步',
      mood: 'happy',
      tags: [{ id: morning.id, name: '晨跑' }],
    });
  });
});
