import { describe, expect, it } from 'vitest';

import { localDateOf } from './time.ts';

describe('localDateOf', () => {
  it('uses the record time zone for the local date', () => {
    // 台北 2026-12-02 07:30 = UTC 2026-12-01 23:30
    const ms = Date.parse('2026-12-01T23:30:00Z');

    expect(localDateOf(ms, 'Asia/Taipei')).toBe('2026-12-02');
    expect(localDateOf(ms, 'UTC')).toBe('2026-12-01');
  });
});
