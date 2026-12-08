import { describe, expect, it } from 'vitest';

import { passwordSchema } from './auth';

describe('passwordSchema（FR-AUTH-05）', () => {
  it.each([
    ['7 碼', 'abc1234', false],
    ['只有英文', 'abcdefgh', false],
    ['只有數字', '12345678', false],
    ['8 碼且含英文與數字', 'abcd1234', true],
    ['大寫英文與數字', 'ABCD1234', true],
  ])(
    'AC-AUTH-02 password schema rejects 7 characters, letters only and digits only：%s',
    (_, value, ok) => {
      expect(passwordSchema.safeParse(value).success).toBe(ok);
    },
  );
});
