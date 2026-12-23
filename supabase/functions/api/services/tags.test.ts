import { describe, expect, it } from 'vitest';

import { sortByRecentUse } from './tags.ts';

const use = (startedAt: string, deletedAt: string | null = null) => ({
  activity: { started_at: startedAt, deleted_at: deletedAt },
});

describe('標籤排序（最近標籤）', () => {
  it('最近用在紀錄上的標籤在前，沒用過的排在後面，已刪除的紀錄不算', () => {
    const tags = [
      { id: 'never-old', name: '舊的', created_at: '2026-11-01T00:00:00Z', activity_tags: [] },
      {
        id: 'morning',
        name: '晨跑',
        created_at: '2026-11-02T00:00:00Z',
        activity_tags: [use('2026-12-01T00:00:00Z'), use('2026-12-10T00:00:00Z')],
      },
      {
        id: 'commute',
        name: '通勤',
        created_at: '2026-11-03T00:00:00Z',
        activity_tags: [use('2026-12-05T00:00:00Z')],
      },
      {
        id: 'only-deleted',
        name: '已刪',
        created_at: '2026-11-04T00:00:00Z',
        activity_tags: [use('2026-12-20T00:00:00Z', '2026-12-21T00:00:00Z')],
      },
      { id: 'never-new', name: '新的', created_at: '2026-12-15T00:00:00Z', activity_tags: null },
    ];

    expect(sortByRecentUse(tags).map((tag) => tag.id)).toEqual([
      'morning',
      'commute',
      'never-new',
      'only-deleted',
      'never-old',
    ]);
  });

  it('只回傳 id 與 name', () => {
    const [tag] = sortByRecentUse([
      { id: 't1', name: '晨跑', created_at: '2026-11-01T00:00:00Z', activity_tags: [] },
    ]);
    expect(tag).toEqual({ id: 't1', name: '晨跑' });
  });
});
