import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import {
  activityDetailResponseSchema,
  activityListQuerySchema,
  activityListResponseSchema,
  batchActivitiesRequestSchema,
  defaultActivityTitle,
  parseMoodsParam,
  parseTypesParam,
  createGpsActivityRequestSchema,
  createManualActivityRequestSchema,
  noteSchema,
  updateActivityRequestSchema,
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

describe('備註上限（#215，暫定 500 字）', () => {
  it.each([
    ['剛好 500 字', '字'.repeat(500), true],
    ['501 字', '字'.repeat(501), false],
    ['500 個 emoji 以 500 字計', '😀'.repeat(500), true],
    ['501 個 emoji', '😀'.repeat(501), false],
    ['空字串', '', true],
  ])('rejects a note over 500 characters and accepts exactly 500：%s', (_, note, ok) => {
    expect(noteSchema.safeParse(note).success).toBe(ok);
  });

  it('is applied to manual create, GPS create and edit requests, with null and omitted still allowed', () => {
    const long = '字'.repeat(501);
    expect(createManualActivityRequestSchema.shape.note.safeParse(long).success).toBe(false);
    expect(createManualActivityRequestSchema.shape.note.safeParse(null).success).toBe(true);
    expect(createManualActivityRequestSchema.shape.note.safeParse(undefined).success).toBe(true);
    expect(createGpsActivityRequestSchema.shape.note.safeParse(long).success).toBe(false);
    expect(updateActivityRequestSchema.shape.changes.shape.note.safeParse(long).success).toBe(
      false,
    );
    expect(updateActivityRequestSchema.shape.changes.shape.note.safeParse(null).success).toBe(true);
  });
});

describe('個人存取金鑰可讀的回應不含 GPS 座標（#247）', () => {
  // 金鑰可讀紀錄列表與詳情；兩者只有 hasTrack，沒有座標欄位。新增座標欄位時這裡會失敗，需先決定金鑰是否可見
  it.each([
    ['紀錄列表', activityListResponseSchema],
    ['紀錄詳情', activityDetailResponseSchema],
  ])('%s', (_name, schema) => {
    const json = JSON.stringify(z.toJSONSchema(schema));
    expect(json).not.toMatch(/"(lat|lon|latitude|longitude|track|coordinates)"/i);
  });
});
