import { afterEach, describe, expect, it } from 'vitest';

import { sampleActivityApi, sortActivities } from './api.sample';
import type { ActivitySummary, GetActivitiesParams } from './types';

const ALL: GetActivitiesParams = {
  type: null,
  tagIds: [],
  includeHidden: false,
  sort: 'default',
  cursor: null,
};

async function tagId(name: string) {
  const tag = (await sampleActivityApi.getTags()).find((item) => item.name === name);
  if (!tag) throw new Error(`缺少範例標籤 ${name}`);
  return tag.id;
}

async function getAll(params: Partial<GetActivitiesParams> = {}) {
  const first = await sampleActivityApi.getActivities({ ...ALL, ...params });
  const items = [...first.items];
  let cursor = first.nextCursor;
  while (cursor !== null) {
    const page = await sampleActivityApi.getActivities({ ...ALL, ...params, cursor });
    items.push(...page.items);
    cursor = page.nextCursor;
  }
  return items;
}

// 只有速度與開始時間不同的紀錄
const at = (id: string, avgSpeedMps: number | null, hoursAgo: number): ActivitySummary => ({
  id,
  type: 'run',
  startedAt: Date.parse('2026-12-10T00:00:00Z') - hoursAgo * 3_600_000,
  endedAt: Date.parse('2026-12-10T01:00:00Z') - hoursAgo * 3_600_000,
  distanceM: null,
  avgSpeedMps,
  kcal: 100,
  isHidden: false,
  title: id,
  mood: null,
});

describe('範例資料實作', () => {
  it('AC-HIST-01 依開始時間新到舊，每批 20 筆，最後一批 5 筆', async () => {
    const first = await sampleActivityApi.getActivities(ALL);
    const second = await sampleActivityApi.getActivities({ ...ALL, cursor: first.nextCursor });
    const items = await getAll();

    expect(first.items).toHaveLength(20);
    expect(second.items).toHaveLength(20);
    expect(items).toHaveLength(65);
    const times = items.map((item) => item.startedAt);
    expect(times).toEqual(times.toSorted((a, b) => b - a));
    expect(new Set(items.map((item) => item.id)).size).toBe(65);
  });

  it.each([
    ['default', (item: ActivitySummary) => item.startedAt, 'desc'],
    ['startAsc', (item: ActivitySummary) => item.startedAt, 'asc'],
    ['kcalDesc', (item: ActivitySummary) => item.kcal, 'desc'],
    ['kcalAsc', (item: ActivitySummary) => item.kcal, 'asc'],
    ['speedDesc', (item: ActivitySummary) => item.avgSpeedMps, 'desc'],
    ['speedAsc', (item: ActivitySummary) => item.avgSpeedMps, 'asc'],
  ] as const)('排序 %s 跨批次成立，沒有數值的排最後', async (sort, valueOf, direction) => {
    const items = await getAll({ sort });
    const values = items.map(valueOf);
    const present = values.filter((value) => value !== null);

    expect(items).toHaveLength(65);
    expect(new Set(items.map((item) => item.id)).size).toBe(65);
    expect(values.slice(0, present.length)).toEqual(present);
    expect(present).toEqual(present.toSorted((a, b) => (direction === 'asc' ? a - b : b - a)));
  });

  it('AC-HIST-02 依類型過濾', async () => {
    const items = await getAll({ type: 'run' });

    expect(items.length).toBeGreaterThan(0);
    expect(items.every((item) => item.type === 'run')).toBe(true);
  });

  it('AC-HIST-03 預設不含隱藏紀錄', async () => {
    const visible = await getAll();
    const withHidden = await getAll({ includeHidden: true });

    expect(visible.some((item) => item.isHidden)).toBe(false);
    expect(withHidden.filter((item) => item.isHidden)).toHaveLength(2);
    expect(withHidden).toHaveLength(67);
  });

  it('AC-HIST-05 多個標籤取任一符合，與類型同時篩選時兩者都要符合', async () => {
    const morning = await tagId('晨跑');
    const interval = await tagId('間歇');
    const one = await getAll({ tagIds: [morning] });
    const both = await getAll({ tagIds: [morning, interval] });
    const bothWalk = await getAll({ tagIds: [morning, interval], type: 'walk' });

    expect(one.length).toBeGreaterThan(0);
    expect(both.length).toBeGreaterThan(one.length);
    expect(bothWalk.length).toBeGreaterThan(0);
    expect(bothWalk.length).toBeLessThan(both.length);
    expect(bothWalk.every((item) => item.type === 'walk')).toBe(true);
  });

  // 會改到範例資料的內容，放在最後
  it('刪除後不再回傳該紀錄', async () => {
    await sampleActivityApi.deleteActivities(['sample-1', 'sample-2']);
    const items = await getAll({ includeHidden: true });

    expect(items).toHaveLength(65);
    expect(items.map((item) => item.id)).not.toContain('sample-1');
  });

  describe('依速度排序（規格範例：速度 2.5、無、5、1.4）', () => {
    const records = [at('a', 2.5, 0), at('none', null, 1), at('c', 5, 2), at('d', 1.4, 3)];

    it('速度快：5、2.5、1.4、沒有速度的排最後', () => {
      expect(sortActivities(records, 'speedDesc').map((item) => item.avgSpeedMps)).toEqual([
        5,
        2.5,
        1.4,
        null,
      ]);
    });

    it('速度慢：1.4、2.5、5、沒有速度的仍排最後', () => {
      expect(sortActivities(records, 'speedAsc').map((item) => item.avgSpeedMps)).toEqual([
        1.4,
        2.5,
        5,
        null,
      ]);
    });

    it('不改動傳入的陣列', () => {
      sortActivities(records, 'speedDesc');
      expect(records.map((item) => item.id)).toEqual(['a', 'none', 'c', 'd']);
    });
  });

  describe('?mock= 預覽各種畫面', () => {
    afterEach(() => {
      window.history.pushState(null, '', '/');
    });

    it('mock=empty 第一批沒有紀錄', async () => {
      window.history.pushState(null, '', '/history?mock=empty');
      expect(await sampleActivityApi.getActivities(ALL)).toEqual({ items: [], nextCursor: null });
    });

    it('mock=error 第一批失敗，之後的批次不受影響', async () => {
      window.history.pushState(null, '', '/history?mock=error');
      await expect(sampleActivityApi.getActivities(ALL)).rejects.toMatchObject({ code: 'network' });
      const next = await sampleActivityApi.getActivities({ ...ALL, cursor: 'sample-1' });
      expect(next.items.length).toBeGreaterThan(0);
    });

    it('沒有 mock 時照常回傳紀錄', async () => {
      const page = await sampleActivityApi.getActivities(ALL);
      expect(page.items).toHaveLength(20);
    });
  });
});
