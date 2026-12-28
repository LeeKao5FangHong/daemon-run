import { describe, expect, it } from 'vitest';

import { passwordSchema, signupRequestSchema } from './auth';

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

describe('signup 暱稱上限（#215，暫定 20 字）', () => {
  const signup = (nickname: string) =>
    signupRequestSchema.safeParse({ nickname, email: 'a@example.com', password: 'abcd1234' })
      .success;

  it.each([
    ['剛好 20 字', '字'.repeat(20), true],
    ['21 字', '字'.repeat(21), false],
    ['20 個 emoji 以 20 字計', '😀'.repeat(20), true],
    ['21 個 emoji', '😀'.repeat(21), false],
    ['前後空白不計入', `  ${'字'.repeat(20)}  `, true],
    ['只有空白', '   ', false],
  ])('rejects a nickname over 20 characters and accepts exactly 20：%s', (_, nickname, ok) => {
    expect(signup(nickname)).toBe(ok);
  });
});
