import { afterEach, describe, expect, it, vi } from 'vitest';

import { DAY_MS } from '@/lib/taipeiTime';

import { sampleActivityApi as api } from './api.sample';
import type { ActivityDetail, NewActivity } from './types';

const START = Date.parse('2026-11-01T00:00:00Z');

function input(overrides: Partial<NewActivity> = {}): NewActivity {
  return {
    title: '白天的健走',
    type: 'walk',
    startedAt: START,
    endedAt: START + 1_800_000,
    distanceM: 3000,
    ascentM: null,
    source: 'manual',
    note: null,
    tagNames: [],
    mood: 'neutral',
    ...overrides,
  };
}

const fieldsOf = (detail: ActivityDetail) => detail.edits[0].changes.map((change) => change.field);

const ALL = {
  keyword: '',
  types: [],
  tagIds: [],
  moods: [],
  includeHidden: false,
  minDistanceM: null,
  maxDistanceM: null,
  fromDay: null,
  toDay: null,
  sort: 'default' as const,
  cursor: null,
};

// 最近刪除的全部紀錄（最多 20 筆一批，測試的資料不會超過）
async function list(overrides: { deleted?: boolean; keyword?: string } = {}) {
  return (await api.getActivities({ ...ALL, ...overrides })).items;
}

async function create(overrides: Partial<NewActivity> = {}) {
  const { activityId } = await api.createActivity(input(overrides));
  return api.getActivity(activityId);
}

afterEach(() => {
  vi.useRealTimers();
});

describe('紀錄編修的範例資料', () => {
  it('AC-EDIT-01 改類型會重算熱量並留下改前改後', async () => {
    const before = await create({ source: 'web_gps' });
    await api.updateActivity(before.id, input({ source: 'web_gps', type: 'run' }), 1);
    const after = await api.getActivity(before.id);

    expect(after.kcal).not.toBe(before.kcal);
    expect(after.version).toBe(2);
    expect(after.edits[0].changes).toEqual([{ field: 'type', before: 'walk', after: 'run' }]);
  });

  it('AC-EDIT-04 改時間後，列表與詳情看到同樣的熱量與時間', async () => {
    const title = '同步測試用紀錄';
    const before = await create({ title });
    await api.updateActivity(
      before.id,
      input({ title, endedAt: START + 3_600_000 }),
      before.version,
    );
    const detail = await api.getActivity(before.id);
    const listed = (await list({ keyword: title })).find((item) => item.id === before.id);

    expect(detail.kcal).not.toBe(before.kcal);
    expect(listed).toMatchObject({ kcal: detail.kcal, endedAt: detail.endedAt });
  });

  it('AC-EDIT-02 GPS 紀錄改爬升被拒絕', async () => {
    const { id } = await create({ source: 'gpx' });
    await expect(api.updateActivity(id, input({ ascentM: 10 }), 1)).rejects.toMatchObject({
      code: 'field_read_only',
    });
  });

  it('AC-EDIT-08 版本過期回傳 conflict 且不覆蓋', async () => {
    const { id } = await create();
    await api.updateActivity(id, input({ note: '第一次' }), 1);
    await expect(api.updateActivity(id, input({ note: '第二次' }), 1)).rejects.toMatchObject({
      code: 'conflict',
    });
    expect((await api.getActivity(id)).note).toBe('第一次');
  });

  it('AC-EDIT-09 改心情不重算熱量', async () => {
    const before = await create();
    await api.updateActivity(before.id, input({ mood: 'happy' }), 1);
    const after = await api.getActivity(before.id);

    expect(after.kcal).toBe(before.kcal);
    expect(fieldsOf(after)).toEqual(['mood']);
  });

  it('沒有任何改變不留紀錄', async () => {
    const { id } = await create();
    await api.updateActivity(id, input(), 1);
    expect(await api.getActivity(id)).toMatchObject({ version: 1, edits: [] });
  });

  it('AC-EDIT-05 隱藏中改類型先不重算，取消隱藏時才算', async () => {
    const before = await create();
    await api.setHidden(before.id, true, 1);
    await api.updateActivity(before.id, input({ type: 'run' }), 2);
    expect((await api.getActivity(before.id)).kcal).toBe(before.kcal);

    await api.setHidden(before.id, false, 3);
    const after = await api.getActivity(before.id);
    expect(after.kcal).not.toBe(before.kcal);
    expect(fieldsOf(after)).toEqual(['hidden']);
  });

  it('AC-EDIT-06 刪除後只出現在最近刪除並帶剩餘天數，還原後回來', async () => {
    const { id } = await create();
    await api.deleteActivities([id]);
    const deleted = (await list({ deleted: true })).find((item) => item.id === id);
    expect(deleted?.remainingDays).toBe(30);
    expect((await list()).map((item) => item.id)).not.toContain(id);
    await expect(api.getActivity(id)).rejects.toMatchObject({ code: 'not_found' });

    await api.restoreActivities([id]);
    expect((await list({ deleted: true })).map((item) => item.id)).not.toContain(id);
    expect(fieldsOf(await api.getActivity(id))).toEqual(['deletedAt']);
  });

  it('AC-EDIT-07 刪除滿 30 天看不到也不能還原', async () => {
    vi.useFakeTimers();
    const { id } = await create();
    await api.deleteActivities([id]);
    vi.advanceTimersByTime(30 * DAY_MS);

    expect((await list({ deleted: true })).map((item) => item.id)).not.toContain(id);
    await expect(api.restoreActivities([id])).rejects.toMatchObject({ code: 'not_found' });
  });

  it('AC-EDIT-10 刪除標籤後紀錄保留', async () => {
    const records = await Promise.all([1, 2, 3].map(() => create({ tagNames: ['待刪標籤'] })));
    const tag = (await api.getTags()).find((item) => item.name === '待刪標籤');
    await api.deleteTag(tag?.id ?? '');

    for (const { id } of records) {
      expect((await api.getActivity(id)).tagNames).toEqual([]);
    }
  });
});
