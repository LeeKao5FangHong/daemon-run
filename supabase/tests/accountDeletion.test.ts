// 刪除帳號與取消刪除（FR-ACC-02、03，spec api-endpoints）
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { callEndpoint, requestAccountDeletion } from './helpers/endpoint.ts';
import { insertProfile, insertRecord } from './helpers/fixtures.ts';
import {
  createAdminClient,
  createAnonClient,
  createTestUser,
  type TestUser,
} from './helpers/testUser.ts';

const admin = createAdminClient();
let user: TestUser;

beforeEach(async () => {
  user = await createTestUser();
  await insertProfile(user.id);
});

afterEach(async () => {
  await user?.cleanup();
});

async function deletionRequestedAt(): Promise<string | null> {
  const { data, error } = await admin
    .from('profiles')
    .select('deletion_requested_at')
    .eq('id', user.id)
    .single();
  if (error) throw error;
  return data.deletion_requested_at;
}

describe('account-delete', () => {
  it('AC-ACC-03 confirming deletion with the password signs the user out', async () => {
    const token = (await user.client.auth.getSession()).data.session!.access_token;

    const response = await callEndpoint<{
      deletionRequestedAt: number;
      deletionScheduledAt: number;
    }>(requestAccountDeletion, user, { password: user.password });

    expect(response.status).toBe(200);
    expect(response.body.deletionScheduledAt - response.body.deletionRequestedAt).toBe(
      30 * 86_400_000,
    );
    expect(await deletionRequestedAt()).not.toBeNull();
    // 所有 session 都已撤銷：原本的 refresh token 換不到新 session，access token 也查不到使用者
    const refreshed = await user.client.auth.refreshSession();
    expect(refreshed.error).not.toBeNull();
    const { error } = await admin.auth.getUser(token);
    expect(error).not.toBeNull();
    // 信箱收到通知：建立了帶信箱管道的帳號安全通知，由寄件佇列寄出
    const { data: notifications } = await admin
      .from('notifications')
      .select('type, channels, payload')
      .eq('user_id', user.id);
    expect(notifications).toEqual([
      {
        type: 'account_security',
        channels: ['in_app', 'email'],
        payload: {
          kind: 'deletion_requested',
          occurredAt: response.body.deletionRequestedAt,
          deletionScheduledAt: response.body.deletionScheduledAt,
        },
      },
    ]);
  });

  it('AC-ACC-03 a wrong password returns invalid_password', async () => {
    // 規格範例：密碼為 correct-pass1 的帳號，以 wrong-pass1 申請刪除
    await user.cleanup();
    user = await createTestUser({ password: 'correct-pass1' });
    await insertProfile(user.id);

    const response = await callEndpoint(requestAccountDeletion, user, { password: 'wrong-pass1' });

    expect(response).toEqual({ status: 401, body: { error: { code: 'invalid_password' } } });
    expect(await deletionRequestedAt()).toBeNull();
  });

  it('AC-ACC-04 cancelling deletion restores the account', async () => {
    const id = await insertRecord(user.id, { localDate: '2026-11-15' });
    await callEndpoint(requestAccountDeletion, user, { password: user.password });

    const client = createAnonClient();
    const signedIn = await client.auth.signInWithPassword({
      email: user.email,
      password: user.password,
    });
    expect(signedIn.error).toBeNull();
    const { data, error } = await client.rpc('cancel_account_deletion');

    expect(error).toBeNull();
    expect(data).toEqual({ cancelled: true });
    expect(await deletionRequestedAt()).toBeNull();
    const { data: records } = await client.from('activities').select('id');
    expect(records).toEqual([{ id }]);
  });

  it('the frontend cannot set deletion_requested_at directly', async () => {
    const { error } = await user.client
      .from('profiles')
      .update({ deletion_requested_at: new Date().toISOString() })
      .eq('id', user.id);

    expect(error?.code).toBe('42501');
  });
});
