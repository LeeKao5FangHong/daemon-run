// 79-history-filter-api：游標格式錯誤時回 400 invalid_request（design.md「Failure modes」）
import { describe, expect, it } from 'vitest';

import { decodeListCursor, encodeListCursor } from './activityReads.ts';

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
