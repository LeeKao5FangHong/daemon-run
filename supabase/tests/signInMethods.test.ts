// 帳號有沒有密碼、有沒有連 Google（FR-ACC-11、FR-AUTH-20；migration auth_sign_in_methods）
import { randomUUID } from 'node:crypto';

import { afterEach, describe, expect, it } from 'vitest';

import { createAdminClient, createAnonClient, createTestUser } from './helpers/testUser.ts';

const admin = createAdminClient();
const cleanups: (() => Promise<unknown>)[] = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup();
});

async function methodsOf(userId: string) {
  const { data, error } = await admin.rpc('auth_sign_in_methods', { p_user_id: userId });
  if (error) throw error;
  return data as { has_password: boolean; google_linked: boolean }[];
}

describe('auth_sign_in_methods', () => {
  it('FR-ACC-11 用信箱與密碼建立的帳號：有密碼、沒連 Google', async () => {
    const user = await createTestUser();
    cleanups.push(user.cleanup);

    expect(await methodsOf(user.id)).toEqual([{ has_password: true, google_linked: false }]);
  });

  it('FR-ACC-11 沒有設過密碼的帳號：沒有密碼', async () => {
    const created = await admin.auth.admin.createUser({
      email: `test-${randomUUID()}@example.com`,
      email_confirm: true,
    });
    if (created.error) throw created.error;
    cleanups.push(() => admin.auth.admin.deleteUser(created.data.user.id));

    expect(await methodsOf(created.data.user.id)).toEqual([
      { has_password: false, google_linked: false },
    ]);
  });

  it('沒有這個使用者時不回傳任何列', async () => {
    expect(await methodsOf(randomUUID())).toEqual([]);
  });

  it('只有 service role 可以呼叫，登入的使用者與匿名都不行', async () => {
    const user = await createTestUser();
    cleanups.push(user.cleanup);

    const asUser = await user.client.rpc('auth_sign_in_methods', { p_user_id: user.id });
    const asAnon = await createAnonClient().rpc('auth_sign_in_methods', { p_user_id: user.id });

    expect(asUser.error).not.toBeNull();
    expect(asAnon.error).not.toBeNull();
  });
});
