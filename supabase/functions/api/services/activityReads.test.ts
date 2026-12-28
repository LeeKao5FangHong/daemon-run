// 79-history-filter-api：游標格式錯誤時回 400 invalid_request（design.md「Failure modes」）
import { describe, expect, it } from 'vitest';

import { decodeListCursor, encodeListCursor, listActivities } from './activityReads.ts';

const ID = '0b6f6a8e-3c1d-4c7e-9a52-1f2e3d4c5b6a';

function rawCursor(body: Record<string, unknown>): string {
  return btoa(JSON.stringify(body)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

describe('decodeListCursor', () => {
  it('round-trips the values the database produces', () => {
    const cursors = [
      { v: '7680.0000', at: '2026-12-04 23:30:00+00', id: ID },
      { v: null, at: '2026-12-04 23:30:00.123456+00', id: ID },
      { v: '-1', at: '2026-12-04T23:30:00+08:00', id: ID },
      { v: '1', at: '2026-12-04 23:30:00-15:59:59', id: ID },
      { v: '1', at: '2026-12-04 23:30:00Z', id: ID },
    ];
    for (const cursor of cursors) {
      expect(decodeListCursor(encodeListCursor('distanceAsc', cursor), 'distanceAsc')).toEqual(
        cursor,
      );
    }
  });

  it.each([
    ['blank value', { v: ' ', at: '2026-12-04 23:30:00+00' }],
    ['hex value', { v: '0x10', at: '2026-12-04 23:30:00+00' }],
    ['exponent value', { v: '1e3', at: '2026-12-04 23:30:00+00' }],
    ['year only', { v: '1', at: '2026' }],
    ['missing time zone', { v: '1', at: '2026-12-04 23:30:00' }],
    ['day that does not exist', { v: '1', at: '2026-02-30 00:00:00+00' }],
    ['hour out of range', { v: '1', at: '2026-12-04 24:00:00+00' }],
    ['time zone offset beyond 15 hours', { v: '1', at: '2026-12-04 08:00:00+16' }],
    ['time zone offset minutes out of range', { v: '1', at: '2026-12-04 08:00:00+05:99' }],
  ])('rejects a cursor with a %s as invalid_request', (_name, values) => {
    const cursor = rawCursor({ sort: 'kcalDesc', ...values, id: ID });
    expect(() => decodeListCursor(cursor, 'kcalDesc')).toThrow(
      expect.objectContaining({ code: 'invalid_request' }),
    );
  });

  it('rejects a cursor made for another sort', () => {
    const cursor = encodeListCursor('default', { v: null, at: '2026-12-04 23:30:00+00', id: ID });
    expect(() => decodeListCursor(cursor, 'startAsc')).toThrow(
      expect.objectContaining({ code: 'invalid_request' }),
    );
  });
});

// 搜尋「#標籤 #標籤」：換成這些標籤的 id 後交給 list_activities（符合任一個）
describe('listActivities 多標籤搜尋', () => {
  const TAGS = [
    { id: '11111111-1111-4111-8111-111111111111', name: '河濱公園' },
    { id: '22222222-2222-4222-8222-222222222222', name: '通勤' },
    { id: '33333333-3333-4333-8333-333333333333', name: '跑步' },
  ];

  async function search(keyword: string) {
    const calls: Record<string, unknown>[] = [];
    const db = {
      from: () => ({ select: async () => ({ data: TAGS, error: null }) }),
      rpc: async (_name: string, args: Record<string, unknown>) => {
        calls.push(args);
        return { data: [], error: null };
      },
    };
    await listActivities(db as never, {
      keyword,
      includeHidden: false,
      sort: 'default',
      limit: 20,
    });
    return calls[0]!;
  }

  it('turns two tags into their ids and drops the keyword', async () => {
    const args = await search('#河濱公園 #通勤');
    expect(args.p_keyword).toBeNull();
    expect(args.p_tag_ids).toEqual([TAGS[0]!.id, TAGS[1]!.id]);
  });

  it('matches tag names case-insensitively and ignores extra spaces', async () => {
    const args = await search('  #跑步    #通勤 ');
    expect(args.p_tag_ids).toEqual([TAGS[1]!.id, TAGS[2]!.id]);
  });

  it('uses an id that matches nothing when no tag has that name', async () => {
    const args = await search('#不存在 #也不存在');
    expect(args.p_tag_ids).toEqual(['00000000-0000-0000-0000-000000000000']);
  });

  it('leaves a single tag or a plain keyword to the database', async () => {
    const single = await search('#河濱公園');
    expect(single.p_keyword).toBe('#河濱公園');
    expect(single.p_tag_ids).toBeNull();
    const plain = await search('晨跑 河濱');
    expect(plain.p_keyword).toBe('晨跑 河濱');
  });
});
