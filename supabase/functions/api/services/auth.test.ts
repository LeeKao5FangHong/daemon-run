// 不連網路的單元測試：判斷 Supabase Auth 的登出錯誤是否代表 session 已經不存在
import { AuthApiError, AuthSessionMissingError } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';

import { isAlreadySignedOut } from './auth.ts';

describe('isAlreadySignedOut', () => {
  it.each([
    ['session 已不存在（400 AuthSessionMissingError）', new AuthSessionMissingError(), true],
    ['401', new AuthApiError('unauthorized', 401, 'bad_jwt'), true],
    ['404', new AuthApiError('not found', 404, 'session_not_found'), true],
    ['500', new AuthApiError('server error', 500, 'unexpected_failure'), false],
    ['沒有錯誤', null, false],
  ])('%s', (_, error, expected) => {
    expect(isAlreadySignedOut(error)).toBe(expected);
  });
});
