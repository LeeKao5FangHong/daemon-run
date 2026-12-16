import { describe, expect, it } from 'vitest';

import {
  activityListQuerySchema,
  batchActivitiesRequestSchema,
  defaultActivityTitle,
  parseMoodsParam,
  parseTypesParam,
} from './activities';

// 台北時區（UTC+8）的當地時間換成 epoch 毫秒
const taipei = (hhmm: string) => Date.parse(`2026-12-08T${hhmm}:00+08:00`);

describe('defaultActivityTitle（FR-REC-13、02-activity/README.md「預設標題」）', () => {
  it('AC-REC-10 a run started at 18:00 gets the dusk title', () => {
    expect(defaultActivityTitle('run', taipei('18:00'), 'Asia/Taipei')).toBe('黃昏的跑步');
  });

  it.each([
    ['06:59', '夜晚的健走'],
    ['07:00', '白天的健走'],
    ['15:30', '黃昏的健走'],
    ['19:00', '夜晚的健走'],
  ])('AC-REC-11 default title periods include the lower bound：%s', (hhmm, title) => {
    expect(defaultActivityTitle('walk', taipei(hhmm), 'Asia/Taipei')).toBe(title);
  });

  it('uses the record time zone and the ride label', () => {
    // 台北 12:00 是東京 13:00，都在白天
    expect(defaultActivityTitle('ride', taipei('12:00'), 'Asia/Tokyo')).toBe('白天的自行車');
    // 台北 18:30 是 UTC 10:30：依紀錄時區 UTC 判斷為白天
    expect(defaultActivityTitle('ride', taipei('18:30'), 'UTC')).toBe('白天的自行車');
  });
});

describe('activityListQuerySchema（FR-HIST-03、06、12～15）', () => {
  it('accepts every filter and sort parameter', () => {
    const parsed = activityListQuerySchema.parse({
      keyword: '#晨跑',
      types: 'run,walk',
      moods: 'happy,sad',
      minDistanceM: '3000',
      maxDistanceM: '5000',
      fromDate: '2026-12-02',
      toDate: '2026-12-03',
      sort: 'distanceAsc',
    });
    expect(parsed).toMatchObject({ minDistanceM: 3000, maxDistanceM: 5000, sort: 'distanceAsc' });
    expect(parseTypesParam(parsed.types, undefined)).toEqual(['run', 'walk']);
    expect(parseMoodsParam(parsed.moods)).toEqual(['happy', 'sad']);
  });

  it('defaults the sort to newest first', () => {
    expect(activityListQuerySchema.parse({}).sort).toBe('default');
  });

  it.each([
    { types: 'run,swim' },
    { moods: 'angry' },
    { minDistanceM: '-1' },
    { fromDate: '2026-13-01' },
    { sort: 'title' },
  ])('rejects invalid values：%o', (query) => {
    expect(activityListQuerySchema.safeParse(query).success).toBe(false);
  });

  it('merges the legacy type parameter into types', () => {
    expect(parseTypesParam(undefined, 'ride')).toEqual(['ride']);
    expect(parseTypesParam('run', 'ride')).toEqual(['run', 'ride']);
    expect(parseTypesParam(undefined, undefined)).toBeUndefined();
  });
});

describe('batchActivitiesRequestSchema（FR-EDIT-10）', () => {
  const id = '00000000-0000-4000-8000-000000000001';

  it('accepts 1 to 100 ids without a version', () => {
    expect(batchActivitiesRequestSchema.parse({ ids: [id] })).toEqual({ ids: [id] });
  });

  it.each([{ ids: [] }, { ids: ['x'] }, { ids: Array.from({ length: 101 }, () => id) }])(
    'rejects empty, malformed or too many ids',
    (body) => {
      expect(batchActivitiesRequestSchema.safeParse(body).success).toBe(false);
    },
  );
});
