import { describe, expect, it } from 'vitest';

import { maskEmail, readResetFlowEmail } from './authRoutes';

describe('maskEmail', () => {
  it('AC-AUTH-11 只顯示前兩個字與網域', () => {
    expect(maskEmail('esther@mail.com')).toBe('es***@mail.com');
  });

  it('@ 前只有一兩個字時只留第一個字', () => {
    expect(maskEmail('ab@mail.com')).toBe('a***@mail.com');
    expect(maskEmail('a@mail.com')).toBe('a***@mail.com');
  });
});

describe('readResetFlowEmail', () => {
  it('讀出上一頁傳來的信箱', () => {
    expect(readResetFlowEmail({ email: 'ming@example.com' })).toBe('ming@example.com');
  });

  it('重新整理後沒有信箱時回傳 undefined', () => {
    expect(readResetFlowEmail(null)).toBeUndefined();
    expect(readResetFlowEmail({ email: '' })).toBeUndefined();
  });
});
