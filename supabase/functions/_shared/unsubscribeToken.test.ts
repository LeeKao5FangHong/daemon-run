import { describe, expect, it } from 'vitest';

import { newNonce, signUnsubscribeToken, verifyUnsubscribeToken } from './unsubscribeToken.ts';

const SECRET = 'test-unsubscribe-secret-0123456789abcdef';
const NOW = Date.parse('2026-12-21T00:00:00Z');
const payload = {
  userId: '00000000-0000-4000-8000-000000000001',
  nonce: 'abcdefghijklmnopqrstuv',
  expiresAt: NOW + 1000,
};

describe('unsubscribeToken（NFR-NOTI-04）', () => {
  it('簽章正確且未過期時取回內容', async () => {
    const token = await signUnsubscribeToken(SECRET, payload);
    expect(token).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
    await expect(verifyUnsubscribeToken(SECRET, token, NOW)).resolves.toEqual(payload);
  });

  it('過期的 token 無效', async () => {
    const token = await signUnsubscribeToken(SECRET, payload);
    await expect(verifyUnsubscribeToken(SECRET, token, NOW + 1000)).resolves.toBeNull();
  });

  it('換了金鑰或改了內容都無效', async () => {
    const token = await signUnsubscribeToken(SECRET, payload);
    await expect(verifyUnsubscribeToken(`${SECRET}x`, token, NOW)).resolves.toBeNull();

    const [, signature] = token.split('.');
    const forged = btoa(
      JSON.stringify({
        u: '00000000-0000-4000-8000-000000000002',
        t: 'weekly_summary',
        n: payload.nonce,
        e: payload.expiresAt,
      }),
    )
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '');
    await expect(verifyUnsubscribeToken(SECRET, `${forged}.${signature}`, NOW)).resolves.toBeNull();
  });

  it.each(['', 'abc', 'a.b.c', '!!!.???', 'eyJ9.'])('格式不對的 token「%s」無效', async (token) => {
    await expect(verifyUnsubscribeToken(SECRET, token, NOW)).resolves.toBeNull();
  });

  it('nonce 每次不同，長度符合資料庫限制', () => {
    const a = newNonce();
    expect(a).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
    expect(newNonce()).not.toBe(a);
  });
});
