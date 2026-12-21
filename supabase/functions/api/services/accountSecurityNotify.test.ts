// 帳號安全通知（FR-NOTI-06、FR-ACC-02、AC-ACC-03、AC-AUTH-13）：密碼與刪除帳號成功後建立 account_security 通知。
// 不連網路：Supabase Auth 與 createNotification 都換成假實作。
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../_shared/notify.ts', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createNotification: vi.fn(async () => 'notification-id'),
}));
vi.mock('../deps.ts', () => ({
  verifyPassword: vi.fn(async () => true),
  createAuthClient: vi.fn(() => ({
    auth: {
      signInWithPassword: vi.fn(async () => ({
        data: { session: { access_token: 'new' } },
        error: null,
      })),
    },
  })),
}));

import type { SupabaseClient } from '@supabase/supabase-js';

import { createNotification } from '../../_shared/notify.ts';
import type { ApiDeps } from '../deps.ts';
import type { SessionInfo } from '../session.ts';
import { requestAccountDeletion, DELETION_GRACE_MS } from './account.ts';
import { changePassword, resetPassword } from './auth.ts';

function fakeAdmin() {
  return {
    auth: {
      getUser: vi.fn(async () => ({ data: { user: { id: 'user-1' } }, error: null })),
      admin: {
        signOut: vi.fn(async () => ({ error: null })),
        updateUserById: vi.fn(async () => ({ error: null })),
      },
    },
    from: vi.fn(() => ({
      update: () => ({
        eq: () => ({ select: async () => ({ data: [{ id: 'user-1' }], error: null }) }),
      }),
    })),
  } as unknown as SupabaseClient;
}

function deps(): ApiDeps {
  return { url: 'http://x', anonKey: 'anon', admin: fakeAdmin() } as unknown as ApiDeps;
}

const session: SessionInfo = {
  userId: 'user-1',
  email: 'someone@example.com',
  emailVerified: true,
  accessToken: 'token',
  db: {} as SupabaseClient,
};

beforeEach(() => {
  vi.mocked(createNotification).mockClear();
  vi.useFakeTimers({ now: Date.parse('2026-12-14T01:30:00Z'), toFake: ['Date'] });
});

function lastNotification() {
  return vi.mocked(createNotification).mock.calls.at(-1)?.[1];
}

describe('account security notifications', () => {
  it('AC-ACC-03 requesting deletion creates an account security notification with the deletion date', async () => {
    const now = Date.now();

    await requestAccountDeletion(deps(), session, 'password');

    expect(lastNotification()).toMatchObject({
      userId: 'user-1',
      type: 'account_security',
      title: '帳號待刪除',
      payload: {
        kind: 'deletion_requested',
        occurredAt: now,
        deletionScheduledAt: now + DELETION_GRACE_MS,
      },
    });
  });

  it('AC-AUTH-13 resetting the password creates an account security notification', async () => {
    await resetPassword(deps(), 'reset-token', 'NewPassw0rd!');

    expect(lastNotification()).toMatchObject({
      userId: 'user-1',
      type: 'account_security',
      title: '密碼已變更',
      payload: { kind: 'password_changed', occurredAt: Date.now() },
    });
  });

  it('changing the password from the settings creates an account security notification', async () => {
    await changePassword(deps(), session, { currentPassword: 'old', newPassword: 'NewPassw0rd!' });

    expect(lastNotification()).toMatchObject({
      type: 'account_security',
      payload: { kind: 'password_changed' },
    });
  });

  it('a failure to create the notification does not fail the request', async () => {
    vi.mocked(createNotification).mockRejectedValue(new Error('db down'));

    await expect(requestAccountDeletion(deps(), session, 'password')).resolves.toMatchObject({
      deletionScheduledAt: Date.now() + DELETION_GRACE_MS,
    });
    await expect(resetPassword(deps(), 'reset-token', 'NewPassw0rd!')).resolves.toBeUndefined();

    vi.mocked(createNotification).mockResolvedValue('notification-id');
  });
});
