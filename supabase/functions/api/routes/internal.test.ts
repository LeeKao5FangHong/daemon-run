import { describe, expect, it } from 'vitest';

import { isSameSecret } from './internal.ts';

describe('isSameSecret', () => {
  it('相同才算符合', () => {
    expect(isSameSecret('a'.repeat(32), 'a'.repeat(32))).toBe(true);
    expect(isSameSecret('a'.repeat(32), `${'a'.repeat(31)}b`)).toBe(false);
    expect(isSameSecret('', 'a'.repeat(32))).toBe(false);
  });
});
