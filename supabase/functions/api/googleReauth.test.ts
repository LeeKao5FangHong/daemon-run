// 不連網路的測試：沒有密碼的帳號用 Google 重新確認（FR-ACC-11、AC-ACC-16）
import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import { EndpointError } from '../_shared/errors.ts';
import type { ApiDeps } from './deps.ts';
import { requestAccountDeletion } from './services/account.ts';
import {
  hasRecentGoogleAuth,
  lastGoogleAuthAt,
  REAUTH_WINDOW_MS,
  subjectOf,
} from './services/googleReauth.ts';
import type { SessionInfo } from './session.ts';

vi.mock('../_shared/accountSecurity.ts', () => ({ notifyAccountSecurity: vi.fn() }));

const NOW = Date.UTC(2026, 11, 26, 12, 0, 0);
const sec = (ms: number) => Math.floor(ms / 1000);

/** 只有內容、沒有真的簽章的 token；內容的解讀才是這裡要測的 */
export function fakeToken(payload: Record<string, unknown>): string {
  const body = btoa(JSON.stringify(payload))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
  return `header.${body}.signature`;
}

describe('hasRecentGoogleAuth', () => {
  it('AC-ACC-16 5 分鐘內用 Google 登入過：通過', () => {
    const token = fakeToken({ amr: [{ method: 'oauth', timestamp: sec(NOW - 60_000) }] });

    expect(hasRecentGoogleAuth(token, NOW)).toBe(true);
  });

  it('超過 5 分鐘：不通過', () => {
    const token = fakeToken({
      amr: [{ method: 'oauth', timestamp: sec(NOW - REAUTH_WINDOW_MS - 2_000) }],
    });

    expect(hasRecentGoogleAuth(token, NOW)).toBe(false);
  });

  it('只有密碼登入的紀錄、沒有 amr、不是 token：不通過', () => {
    expect(
      hasRecentGoogleAuth(fakeToken({ amr: [{ method: 'password', timestamp: sec(NOW) }] }), NOW),
    ).toBe(false);
    expect(hasRecentGoogleAuth(fakeToken({ sub: 'u1' }), NOW)).toBe(false);
    expect(hasRecentGoogleAuth('not-a-token', NOW)).toBe(false);
    expect(hasRecentGoogleAuth('', NOW)).toBe(false);
  });

  it('時間在未來超過一分鐘：不通過', () => {
    const token = fakeToken({ amr: [{ method: 'oauth', timestamp: sec(NOW + 10 * 60_000) }] });

    expect(hasRecentGoogleAuth(token, NOW)).toBe(false);
  });

  it('有多筆時取最近的一筆', () => {
    const token = fakeToken({
      amr: [
        { method: 'oauth', timestamp: sec(NOW - 3_600_000) },
        { method: 'password', timestamp: sec(NOW - 1_000) },
        { method: 'oauth', timestamp: sec(NOW - 30_000) },
      ],
    });

    expect(lastGoogleAuthAt(token)).toBe(sec(NOW - 30_000) * 1000);
    expect(hasRecentGoogleAuth(token, NOW)).toBe(true);
  });
});

describe('subjectOf', () => {
  it('讀出 token 的使用者 id；讀不出來回傳 undefined', () => {
    expect(subjectOf(fakeToken({ sub: 'u1' }))).toBe('u1');
    expect(subjectOf('garbage')).toBeUndefined();
  });
});

function fakeDeps(hasPassword: boolean) {
  const signOut = vi.fn(async () => ({ error: null }));
  const update = vi.fn();
  const admin = {
    rpc: async () => ({ data: [{ has_password: hasPassword, google_linked: true }], error: null }),
    from: () => ({
      update: (values: unknown) => {
        update(values);
        return { eq: () => ({ select: async () => ({ data: [{ id: 'u1' }], error: null }) }) };
      },
    }),
    auth: { admin: { signOut } },
  } as unknown as SupabaseClient;
  return { deps: { admin } as unknown as ApiDeps, signOut, update };
}

function sessionWith(accessToken: string): SessionInfo {
  return { userId: 'u1', email: 'a@b.c', emailVerified: true, accessToken } as SessionInfo;
}

describe('requestAccountDeletion（沒有密碼的帳號）', () => {
  it('AC-ACC-16 剛用 Google 確認過：進入待刪除期並登出所有裝置', async () => {
    const { deps, signOut, update } = fakeDeps(false);
    const token = fakeToken({ amr: [{ method: 'oauth', timestamp: sec(Date.now()) }] });

    const result = await requestAccountDeletion(deps, sessionWith(token), undefined);

    expect(update).toHaveBeenCalledOnce();
    expect(signOut).toHaveBeenCalledWith(token, 'global');
    expect(result.deletionScheduledAt - result.deletionRequestedAt).toBe(30 * 24 * 3_600_000);
  });

  it('AC-ACC-16 沒有重新確認：回 reauth_required，帳號不變', async () => {
    const { deps, signOut, update } = fakeDeps(false);
    const token = fakeToken({ amr: [{ method: 'oauth', timestamp: sec(Date.now() - 3_600_000) }] });

    await expect(requestAccountDeletion(deps, sessionWith(token), undefined)).rejects.toMatchObject(
      { code: 'reauth_required' },
    );

    expect(update).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
  });

  it('有密碼的帳號：不能用 Google 確認代替密碼', async () => {
    const { deps, update } = fakeDeps(true);
    const token = fakeToken({ amr: [{ method: 'oauth', timestamp: sec(Date.now()) }] });

    const error = await requestAccountDeletion(deps, sessionWith(token), undefined).catch(
      (cause: unknown) => cause,
    );

    expect(error).toBeInstanceOf(EndpointError);
    expect(error).toMatchObject({ code: 'invalid_password' });
    expect(update).not.toHaveBeenCalled();
  });
});
