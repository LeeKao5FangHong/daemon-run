// 79-history-filter-api：批次刪除與還原（spec api-endpoints「Batch delete and batch restore change all records
// in one transaction without versions」；spec data-schema「List and batch database functions keep access limited
// to the owner」）。
import { randomUUID } from 'node:crypto';

import { afterAll, describe, expect, it } from 'vitest';

import { getActivity, saveActivityBatch } from '../functions/_shared/activityStore.ts';
import { callApi } from './helpers/api.ts';
import { insertProfile, insertRecord } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
const users: TestUser[] = [];
const DAY_MS = 86_400_000;

async function newUser(): Promise<TestUser> {
  const user = await createTestUser();
  users.push(user);
  await insertProfile(user.id);
  return user;
}

afterAll(async () => {
  for (const user of users) await user.cleanup();
});

interface BatchResult {
  activityIds: string[];
}

async function batch(user: TestUser, action: 'delete' | 'restore', ids: string[]) {
  return callApi<BatchResult>(`POST /activities/batch-${action}`, { user, body: { ids } });
}

async function deletedAt(id: string): Promise<string | null> {
  const { data, error } = await admin.from('activities').select('deleted_at').eq('id', id).single();
  if (error) throw error;
  return data.deleted_at as string | null;
}

async function setDeletedAt(id: string, at: number) {
  const { error } = await admin
    .from('activities')
    .update({ deleted_at: new Date(at).toISOString() })
    .eq('id', id);
  if (error) throw error;
}

async function deleteEdits(id: string) {
  const { data, error } = await admin
    .from('activity_edits')
    .select('changes')
    .eq('activity_id', id)
    .returns<{ changes: { field: string; before: unknown; after: unknown }[] }[]>();
  if (error) throw error;
  return data.filter(({ changes }) => changes.some((change) => change.field === 'deletedAt'));
}

async function dayKcal(userId: string, localDate: string): Promise<number> {
  const { data, error } = await admin
    .from('daily_summaries')
    .select('kcal')
    .eq('user_id', userId)
    .eq('local_date', localDate)
    .maybeSingle();
  if (error) throw error;
  return Number(data?.kcal ?? 0);
}

interface ListPage {
  items: { id: string; remainingDays?: number }[];
}

describe('POST /activities/batch-delete and batch-restore', () => {
  it('AC-EDIT-13 batch delete moves the selected records to recently deleted', async () => {
    const user = await newUser();
    const first = await insertRecord(user.id, { localDate: '2026-11-01' });
    const second = await insertRecord(user.id, { localDate: '2026-11-01', startOffsetMin: 60 });
    const third = await insertRecord(user.id, { localDate: '2026-11-01', startOffsetMin: 120 });
    const before = await dayKcal(user.id, '2026-11-01');

    const response = await batch(user, 'delete', [first, second]);
    expect(response.status).toBe(200);
    expect(response.body.activityIds).toEqual([first, second]);

    const listed = await callApi<ListPage>('GET /activities', { user });
    expect(listed.body.items.map((item) => item.id)).toEqual([third]);
    const deleted = await callApi<ListPage>('GET /activities/deleted', { user });
    expect(deleted.body.items.map((item) => item.id).toSorted()).toEqual(
      [first, second].toSorted(),
    );
    expect(deleted.body.items.every((item) => item.remainingDays === 30)).toBe(true);
    expect(await deleteEdits(first)).toHaveLength(1);
    expect(await deleteEdits(second)).toHaveLength(1);
    // 當日彙總只剩第三筆
    expect(await dayKcal(user.id, '2026-11-01')).toBeLessThan(before);

    // 批次還原：兩筆回到列表，各再留一筆編修紀錄，當日熱量回到原值
    const restored = await batch(user, 'restore', [first, second]);
    expect(restored.status).toBe(200);
    expect(restored.body.activityIds).toEqual([first, second]);
    expect(await deletedAt(first)).toBeNull();
    expect(await deletedAt(second)).toBeNull();
    expect(await deleteEdits(first)).toHaveLength(2);
    expect(await dayKcal(user.id, '2026-11-01')).toBeCloseTo(before, 6);
  });

  it('AC-EDIT-14 batch restore fails as a whole when one record expired', async () => {
    const user = await newUser();
    const a = await insertRecord(user.id, { localDate: '2026-11-01' });
    const b = await insertRecord(user.id, { localDate: '2026-11-02' });
    await setDeletedAt(a, Date.now() - DAY_MS);
    await setDeletedAt(b, Date.now() - 30 * DAY_MS - 60_000);

    const response = await batch(user, 'restore', [a, b]);
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: { code: 'not_found' } });
    expect(await deletedAt(a)).not.toBeNull();
    expect(await deletedAt(b)).not.toBeNull();
  });

  it('AC-EDIT-15 batch delete ignores record versions', async () => {
    const user = await newUser();
    const edited = await insertRecord(user.id, { localDate: '2026-11-01' });
    const other = await insertRecord(user.id, { localDate: '2026-11-02' });
    const { data } = await admin.from('activities').select('version').eq('id', edited).single();
    // 在另一個分頁編輯過：版本改變
    const patch = await callApi(`PATCH /activities/${edited}`, {
      user,
      body: { version: data!.version, changes: { note: '另一個分頁' } },
    });
    expect(patch.status).toBe(200);

    const response = await batch(user, 'delete', [edited, other]);
    expect(response.status).toBe(200);
    expect(await deletedAt(edited)).not.toBeNull();
    expect(await deletedAt(other)).not.toBeNull();
  });

  it('AC-EDIT-16 a failure on the second record leaves both records and the daily kcal unchanged', async () => {
    const user = await newUser();
    const first = await insertRecord(user.id, { localDate: '2026-11-01' });
    const second = await insertRecord(user.id, { localDate: '2026-11-01', startOffsetMin: 60 });
    const before = await dayKcal(user.id, '2026-11-01');
    const now = Date.now();
    const current = await getActivity(admin, user.id, first);
    const secondCurrent = await getActivity(admin, user.id, second);

    // 第一筆正常寫入；第二筆的版本不符，save_activity_results 丟出 conflict
    await expect(
      saveActivityBatch(admin, [
        {
          userId: user.id,
          activity: { ...current, deletedAt: now },
          edit: { activityId: first, changes: [{ field: 'deletedAt', before: null, after: now }] },
        },
        {
          userId: user.id,
          activity: {
            ...secondCurrent,
            deletedAt: now,
            expectedVersion: secondCurrent.expectedVersion + 99,
          },
        },
        { userId: user.id, refreshDates: ['2026-11-01'] },
      ]),
    ).rejects.toMatchObject({ code: 'conflict' });

    expect(await deletedAt(first)).toBeNull();
    expect(await deletedAt(second)).toBeNull();
    expect(await deleteEdits(first)).toHaveLength(0);
    expect(await dayKcal(user.id, '2026-11-01')).toBe(before);
  });

  it("AC-EDIT-18 batch delete rejects another user's record and skips already deleted records", async () => {
    const userA = await newUser();
    const userB = await newUser();
    const x = await insertRecord(userA.id, { localDate: '2026-11-01' });
    const y = await insertRecord(userA.id, { localDate: '2026-11-02' });
    const z = await insertRecord(userB.id, { localDate: '2026-11-01' });
    await setDeletedAt(y, Date.now() - DAY_MS);
    const yDeletedAt = await deletedAt(y);

    const rejected = await batch(userA, 'delete', [x, z]);
    expect(rejected.status).toBe(404);
    expect(await deletedAt(x)).toBeNull();
    expect(await deletedAt(z)).toBeNull();

    const accepted = await batch(userA, 'delete', [x, y]);
    expect(accepted.status).toBe(200);
    expect(accepted.body.activityIds).toEqual([x]);
    expect(await deletedAt(x)).not.toBeNull();
    expect(await deletedAt(y)).toBe(yDeletedAt);
    expect(await deleteEdits(y)).toHaveLength(0);
  });

  it('returns not_found for an unknown id and skips records that are not deleted on restore', async () => {
    const user = await newUser();
    const kept = await insertRecord(user.id, { localDate: '2026-11-01' });

    expect((await batch(user, 'delete', [kept, randomUUID()])).status).toBe(404);
    const restore = await batch(user, 'restore', [kept]);
    expect(restore.status).toBe(200);
    expect(restore.body.activityIds).toEqual([]);
    expect((await batch(user, 'delete', [])).status).toBe(400);
  });

  it('accepts ids in uppercase and treats both cases as the same record', async () => {
    const user = await newUser();
    const id = await insertRecord(user.id, { localDate: '2026-11-01' });

    const deleted = await batch(user, 'delete', [id.toUpperCase(), id]);
    expect(deleted.status).toBe(200);
    expect(deleted.body.activityIds).toEqual([id]);
    expect(await deletedAt(id)).not.toBeNull();

    const restored = await batch(user, 'restore', [id.toUpperCase()]);
    expect(restored.status).toBe(200);
    expect(restored.body.activityIds).toEqual([id]);
    expect(await deletedAt(id)).toBeNull();
  });

  it('save_activity_batch is not executable with frontend credentials and rolls back on failure', async () => {
    const user = await newUser();
    const id = await insertRecord(user.id, { localDate: '2026-11-01' });
    const current = await getActivity(admin, user.id, id);

    const denied = await user.client.rpc('save_activity_batch', { p_payloads: [] });
    expect(denied.error).not.toBeNull();

    await expect(
      saveActivityBatch(admin, [
        { userId: user.id, activity: { ...current, deletedAt: Date.now() } },
        {
          userId: user.id,
          activity: { ...current, id: randomUUID(), expectedVersion: 1, deletedAt: Date.now() },
        },
      ]),
    ).rejects.toMatchObject({ code: 'not_found' });
    expect(await deletedAt(id)).toBeNull();
  });
});
