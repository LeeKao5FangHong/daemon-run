// 個人存取金鑰（#247；規格沒有，皆為暫定）：連真實的資料庫與 Supabase Auth，驗證 RLS、欄位權限，
// 以及金鑰換到的身分真的只看得到本人的資料。不連網路的行為測試在 supabase/functions/api/routes/accessKeys.test.ts。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { callApi } from './helpers/api.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

let accountA: TestUser;
let accountB: TestUser;
let keyA: string;
let keyAId: string;

beforeAll(async () => {
  accountA = await createTestUser();
  accountB = await createTestUser();
  const created = await callApi<{ key: string; item: { id: string } }>('POST /me/access-keys', {
    user: accountA,
    body: { name: 'test key', expiresInDays: 30, password: accountA.password },
  });
  expect(created.status).toBe(201);
  keyA = created.body.key;
  keyAId = created.body.item.id;
});

afterAll(async () => {
  await accountA?.cleanup();
  await accountB?.cleanup();
});

const withKey = (key: string) => ({ headers: { Authorization: `Bearer ${key}` } });

describe('個人存取金鑰與資料庫', () => {
  it('資料庫只存雜湊，找不到明文', async () => {
    const { data, error } = await createAdminClient()
      .from('access_keys')
      .select('*')
      .eq('id', keyAId);
    expect(error).toBeNull();
    expect(JSON.stringify(data)).not.toContain(keyA.slice(4));
    expect(data?.[0]?.key_hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('使用者端的 client 看不到別人的金鑰，也讀不到雜湊', async () => {
    const other = await accountB.client.from('access_keys').select('id').eq('id', keyAId);
    expect(other.error).toBeNull();
    expect(other.data).toEqual([]);

    const hash = await accountA.client.from('access_keys').select('key_hash').eq('id', keyAId);
    expect(hash.error).not.toBeNull();

    const insert = await accountA.client
      .from('access_keys')
      .insert({ user_id: accountA.id, name: 'x', prefix: 'drk_xxxxxx', key_hash: 'a'.repeat(64) });
    expect(insert.error).not.toBeNull();
  });

  it('金鑰換到的身分受 RLS 限制，只看得到本人的資料', async () => {
    const admin = createAdminClient();
    const { error } = await admin.from('tags').insert([
      { user_id: accountA.id, name: 'mine' },
      { user_id: accountB.id, name: 'theirs' },
    ]);
    expect(error).toBeNull();

    const response = await callApi<{ items: { name: string }[] }>('GET /tags', withKey(keyA));

    expect(response.status).toBe(200);
    expect(response.body.items.map((tag) => tag.name)).toEqual(['mine']);
  });

  it('寫入與金鑰管理被拒絕；撤銷後立即失效', async () => {
    const write = await callApi('POST /tags', { ...withKey(keyA), body: { name: 'nope' } });
    expect(write.status).toBe(403);
    const manage = await callApi('GET /me/access-keys', withKey(keyA));
    expect(manage.status).toBe(403);

    const revoked = await callApi(`DELETE /me/access-keys/${keyAId}`, { user: accountA });
    expect(revoked.status).toBe(204);
    const after = await callApi('GET /tags', withKey(keyA));
    expect(after.status).toBe(401);
  });

  it('過期的金鑰被拒絕', async () => {
    const created = await callApi<{ key: string; item: { id: string } }>('POST /me/access-keys', {
      user: accountA,
      body: { name: 'short lived', password: accountA.password },
    });
    await createAdminClient()
      .from('access_keys')
      .update({ expires_at: new Date(Date.now() - 1000).toISOString() })
      .eq('id', created.body.item.id);

    const response = await callApi('GET /tags', withKey(created.body.key));

    expect(response.status).toBe(401);
  });

  it('範圍存進資料庫，不合法的範圍被資料庫的檢查擋下（#250）', async () => {
    const created = await callApi<{ key: string; item: { id: string; scopes: string[] } }>(
      'POST /me/access-keys',
      {
        user: accountA,
        body: { name: 'tags only', password: accountA.password, scopes: ['tags'] },
      },
    );
    expect(created.body.item.scopes).toEqual(['tags']);

    const stored = await accountA.client
      .from('access_keys')
      .select('scopes')
      .eq('id', created.body.item.id);
    expect(stored.data).toEqual([{ scopes: ['tags'] }]);

    const admin = createAdminClient();
    const invalid = await admin.from('access_keys').update({ scopes: [] }).eq('id', keyAId);
    expect(invalid.error).not.toBeNull();
    const unknown = await admin
      .from('access_keys')
      .update({ scopes: ['wallet'] })
      .eq('id', keyAId);
    expect(unknown.error).not.toBeNull();
  });

  it('範圍外的端點被拒絕，範圍內可讀', async () => {
    const created = await callApi<{ key: string }>('POST /me/access-keys', {
      user: accountA,
      body: { name: 'tags only 2', password: accountA.password, scopes: ['tags'] },
    });

    const allowed = await callApi('GET /tags', withKey(created.body.key));
    const denied = await callApi('GET /trends/summary', withKey(created.body.key));

    expect(allowed.status).toBe(200);
    expect(denied.status).toBe(403);
  });
});
