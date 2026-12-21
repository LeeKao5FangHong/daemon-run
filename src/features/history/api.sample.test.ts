import { afterEach, describe, expect, it } from 'vitest';

import { sampleActivityApi, sortActivities } from './api.sample';
import type { ActivitySummary, GetActivitiesParams } from './types';

const ALL: GetActivitiesParams = {
  keyword: '',
  types: [],
  moods: [],
  minDistanceM: null,
  maxDistanceM: null,
  fromDay: null,
  toDay: null,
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

async function statuses(id: string) {
  return (await sampleActivityApi.getActivity(id)).segments.map((segment) => segment.status);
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

// 只有距離與開始時間不同的紀錄
const at = (id: string, distanceM: number | null, hoursAgo: number): ActivitySummary => ({
  id,
  type: 'run',
  startedAt: Date.parse('2026-12-10T00:00:00Z') - hoursAgo * 3_600_000,
  endedAt: Date.parse('2026-12-10T01:00:00Z') - hoursAgo * 3_600_000,
  movingSec: 3600,
  localDate: '2026-12-10',
  distanceM,
  avgSpeedMps: null,
  kcal: 100,
  isHidden: false,
  title: id,
  mood: null,
});

describe('AC-DTL-01、AC-KCAL-07 範例紀錄詳情', () => {
  it('熱量明細各列小計加總與熱量相差不超過 1 大卡', async () => {
    const first = await sampleActivityApi.getActivity('sample-1');
    expect(first.kcal).toBe(257.6);
    expect(first.weightKg).toBe(60);
    expect(first.kcalBreakdown.map((row) => row.kcal)).toEqual([160, 97.6]);

    const list = await getAll({ includeHidden: true });
    for (const item of list) {
      const detail = await sampleActivityApi.getActivity(item.id);
      const sum = detail.kcalBreakdown.reduce((total, row) => total + row.kcal, 0);
      expect(Math.abs(sum - detail.kcal), item.id).toBeLessThanOrEqual(1);
    }
  });

  it('詳情的列表欄位與列表一致', async () => {
    const list = await getAll({ includeHidden: true });
    for (const item of list) {
      expect(await sampleActivityApi.getActivity(item.id)).toMatchObject(item);
    }
  });

  it('第一筆跑步含一段超速、第四筆含一段閒置，其餘全部計入', async () => {
    expect(await statuses('sample-1')).toEqual(['counted', 'over_speed', 'counted']);
    expect(await statuses('sample-4')).toEqual(['counted', 'idle', 'counted']);
    expect(await statuses('sample-2')).not.toContain('over_speed');
  });

  it('假軌跡：有來源的紀錄有路線，手動輸入的沒有；點都在台北河濱附近', async () => {
    const manual = await sampleActivityApi.getActivity('sample-3');
    expect(manual.source).toBe('manual');
    expect(manual.route).toBeNull();

    const tracked = await sampleActivityApi.getActivity('sample-1');
    expect(tracked.route?.length).toBeGreaterThan(10);
    for (const { lat, lng } of tracked.route ?? []) {
      expect(lat).toBeGreaterThan(25.08);
      expect(lat).toBeLessThan(25.1);
      expect(lng).toBeGreaterThan(121.51);
      expect(lng).toBeLessThan(121.54);
    }
  });

  it('AC-DTL-04 找不到的紀錄得到 404', async () => {
    await expect(sampleActivityApi.getActivity('not-exist')).rejects.toMatchObject({
      status: 404,
    });
  });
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
    ['distanceDesc', (item: ActivitySummary) => item.distanceM, 'desc'],
    ['distanceAsc', (item: ActivitySummary) => item.distanceM, 'asc'],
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
    const items = await getAll({ types: ['run'] });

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
    const bothWalk = await getAll({ tagIds: [morning, interval], types: ['walk'] });

    expect(one.length).toBeGreaterThan(0);
    expect(both.length).toBeGreaterThan(one.length);
    expect(bothWalk.length).toBeGreaterThan(0);
    expect(bothWalk.length).toBeLessThan(both.length);
    expect(bothWalk.every((item) => item.type === 'walk')).toBe(true);
  });

  it('關鍵字比對標題與標籤名稱', async () => {
    const byTitle = await getAll({ keyword: '健走' });
    const byTag = await getAll({ keyword: '通勤' });
    const commute = await getAll({ tagIds: [await tagId('通勤')] });

    expect(byTitle.length).toBeGreaterThan(0);
    expect(byTitle.every((item) => item.title.includes('健走'))).toBe(true);
    expect(byTag).toEqual(commute);
  });

  it('依心情、距離與日期過濾，起訖兩天都包含', async () => {
    const day = Date.parse('2026-12-04T16:00:00Z');
    const happy = await getAll({ moods: ['happy'] });
    const far = await getAll({ minDistanceM: 5000 });
    const oneDay = await getAll({ fromDay: day, toDay: day });

    expect(happy.length).toBeGreaterThan(0);
    expect(happy.every((item) => item.mood === 'happy')).toBe(true);
    expect(far.length).toBeGreaterThan(0);
    expect(far.every((item) => (item.distanceM ?? 0) >= 5000)).toBe(true);
    expect(oneDay).toHaveLength(3);
  });

  // 會改到範例資料的內容，放在最後
  it('AC-REC-01 建立的紀錄回傳 activityId 與熱量，出現在列表，可依新標籤搜尋並讀取詳情', async () => {
    const startedAt = Date.parse('2026-12-20T00:00:00Z');
    const created = await sampleActivityApi.createActivity({
      title: '新紀錄',
      type: 'run',
      startedAt,
      endedAt: startedAt + 3_840_000,
      distanceM: 9000,
      source: 'manual',
      note: '備註',
      tagNames: ['新標籤'],
      mood: 'happy',
    });

    const id = created.activityId;
    const found = await getAll({ keyword: '#新標籤' });
    const detail = await sampleActivityApi.getActivity(id);

    expect(created).toMatchObject({ activityId: id, kcal: detail.kcal, brokenRecords: [] });
    // 示意用的取得徽章，接上後端後由回應決定
    expect(created.badges.map((badge) => badge.badgeId)).toEqual([
      'first-record',
      `first-${detail.type}`,
      'christmas-2026',
    ]);
    expect(found.map((item) => item.id)).toEqual([id]);
    expect(detail).toMatchObject({ note: '備註', route: null, movingSec: 3840 });
    expect(detail.kcalBreakdown.reduce((sum, row) => sum + row.kcal, 0)).toBeCloseTo(
      detail.kcal,
      0,
    );
    await sampleActivityApi.deleteActivities([id]);
  });

  it('刪除後不再回傳該紀錄', async () => {
    await sampleActivityApi.deleteActivities(['sample-1', 'sample-2']);
    const items = await getAll({ includeHidden: true });

    expect(items).toHaveLength(65);
    expect(items.map((item) => item.id)).not.toContain('sample-1');
    // 已刪除的紀錄詳情與找不到一樣回 404
    await expect(sampleActivityApi.getActivity('sample-1')).rejects.toMatchObject({ status: 404 });
  });

  describe('依距離排序（距離 4800、無、9600、2690）', () => {
    const records = [at('a', 4800, 0), at('none', null, 1), at('c', 9600, 2), at('d', 2690, 3)];

    it('降序：沒有距離的排最後', () => {
      expect(sortActivities(records, 'distanceDesc').map((item) => item.distanceM)).toEqual([
        9600,
        4800,
        2690,
        null,
      ]);
    });

    it('升序：沒有距離的仍排最後', () => {
      expect(sortActivities(records, 'distanceAsc').map((item) => item.distanceM)).toEqual([
        2690,
        4800,
        9600,
        null,
      ]);
    });

    it('不改動傳入的陣列', () => {
      sortActivities(records, 'distanceDesc');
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
