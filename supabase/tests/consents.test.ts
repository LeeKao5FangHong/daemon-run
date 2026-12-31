// 條款的同意紀錄（#286；01-member/consent.md、auth.md FR-AUTH-23）
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { currentVersion, type LegalDocument } from '../../src/types/legal.ts';
import { callApi } from './helpers/api.ts';
import { insertProfile } from './helpers/fixtures.ts';
import { createAdminClient, createTestUser, type TestUser } from './helpers/testUser.ts';

const admin = createAdminClient();

const current = (document: LegalDocument) => ({ document, version: currentVersion(document) });
const character = { gender: 'female', heightCm: 165, weightKg: 60, timezone: 'Asia/Taipei' };

async function storedConsents(userId: string) {
  const { data, error } = await admin
    .from('user_consents')
    .select('document, version, agreed_at')
    .eq('user_id', userId)
    .order('document');
  if (error) throw error;
  return data;
}

async function pendingOf(user: TestUser) {
  const { status, body } = await callApi<{ pendingConsents: string[] }>('GET /auth/session', {
    user,
  });
  expect(status).toBe(200);
  return body.pendingConsents;
}

/** 每個測試用自己的帳號，避免同意紀錄互相影響 */
let user: TestUser;
const created: TestUser[] = [];
const newUser = async () => {
  const next = await createTestUser();
  created.push(next);
  return next;
};
beforeEach(async () => {
  user = await newUser();
});
afterAll(async () => {
  for (const item of created) await item.cleanup();
});

describe('POST /me/consents', () => {
  it('AC-CONS-04 記錄帳號、文件、版本與後端產生的時間', async () => {
    await insertProfile(user.id);
    expect(await pendingOf(user)).toEqual(['privacy', 'terms', 'location']);

    const before = Date.now();
    const { status, body } = await callApi('POST /me/consents', {
      user,
      body: { consents: [current('privacy'), current('terms')] },
    });

    expect(status).toBe(200);
    expect(body).toEqual({ pendingConsents: ['location'] });
    const rows = await storedConsents(user.id);
    expect(rows.map(({ document, version }) => ({ document, version }))).toEqual([
      current('privacy'),
      current('terms'),
    ]);
    // 資料庫與這台電腦的時鐘可能差幾秒
    for (const row of rows) {
      expect(Math.abs(Date.parse(row.agreed_at) - before)).toBeLessThan(60_000);
    }
  });

  it('AC-CONS-05 同一版重複送出只留第一筆，之後任何裝置都不再需要同意', async () => {
    const body = { consents: [current('privacy'), current('terms'), current('location')] };
    await callApi('POST /me/consents', { user, body });
    const first = await storedConsents(user.id);
    const again = await callApi('POST /me/consents', { user, body });

    expect(again.status).toBe(200);
    expect(await storedConsents(user.id)).toEqual(first);
    expect(await pendingOf(user)).toEqual([]);
  });

  it('AC-CONS-10 任一筆不是目前版本時整個不記錄，回傳 terms_outdated', async () => {
    const { status, body } = await callApi('POST /me/consents', {
      user,
      body: { consents: [current('privacy'), { document: 'terms', version: '2020-01-01' }] },
    });

    expect(status).toBe(409);
    expect(body).toEqual({ error: { code: 'terms_outdated' } });
    expect(await storedConsents(user.id)).toEqual([]);
  });

  it.each([
    ['沒有任何一筆', { consents: [] }],
    ['沒有這份文件', { consents: [{ document: 'cookies', version: '2027-01-01' }] }],
    ['日期格式不對', { consents: [{ document: 'terms', version: 'latest' }] }],
  ])('格式錯誤回傳 invalid_request：%s', async (_name, body) => {
    expect((await callApi('POST /me/consents', { user, body })).status).toBe(400);
  });

  it('沒有登入時回傳 unauthorized', async () => {
    const { status } = await callApi('POST /me/consents', {
      body: { consents: [current('terms')] },
      headers: { 'X-Requested-With': 'daemon-run' },
    });
    expect(status).toBe(401);
  });
});

describe('建立角色時的同意', () => {
  it('AC-AUTH-30 帶 consents 建立角色後有兩筆目前版本的紀錄', async () => {
    await admin.auth.admin.updateUserById(user.id, { user_metadata: { nickname: '小明' } });
    const { status } = await callApi('POST /me/profile', {
      user,
      body: { ...character, consents: [current('privacy'), current('terms')] },
    });

    expect(status).toBe(201);
    expect((await storedConsents(user.id)).map((row) => row.document)).toEqual([
      'privacy',
      'terms',
    ]);
    // 定位資料說明在第一次使用 GPS 時才問
    expect(await pendingOf(user)).toEqual(['location']);
  });

  it('沒帶 consents（舊版前端）照樣建立角色，之後由同意畫面補問', async () => {
    await admin.auth.admin.updateUserById(user.id, { user_metadata: { nickname: '小明' } });
    const { status } = await callApi('POST /me/profile', { user, body: character });

    expect(status).toBe(201);
    expect(await pendingOf(user)).toEqual(['privacy', 'terms', 'location']);
  });

  it('條款版本過期時不建立角色，也不記錄同意', async () => {
    await admin.auth.admin.updateUserById(user.id, { user_metadata: { nickname: '小明' } });
    const { status, body } = await callApi('POST /me/profile', {
      user,
      body: {
        ...character,
        consents: [current('privacy'), { document: 'terms', version: '2020-01-01' }],
      },
    });

    expect(status).toBe(409);
    expect(body).toEqual({ error: { code: 'terms_outdated' } });
    expect((await callApi('GET /me/profile', { user })).status).toBe(409);
    expect(await storedConsents(user.id)).toEqual([]);
  });
});

describe('AC-CONS-11 同意紀錄只有本人讀得到，而且不能改', () => {
  let other: TestUser;
  beforeAll(async () => {
    other = await newUser();
    await callApi('POST /me/consents', { user: other, body: { consents: [current('terms')] } });
  });

  it('只讀得到自己的紀錄', async () => {
    await callApi('POST /me/consents', { user, body: { consents: [current('privacy')] } });
    const { data, error } = await user.client.from('user_consents').select('user_id, document');
    expect(error).toBeNull();
    expect(data).toEqual([{ user_id: user.id, document: 'privacy' }]);
  });

  it('前端角色不能新增、修改、刪除', async () => {
    await callApi('POST /me/consents', { user, body: { consents: [current('privacy')] } });
    const table = () => user.client.from('user_consents');
    const results = await Promise.all([
      table().insert({ user_id: user.id, document: 'location', version: '2027-01-01' }),
      table().update({ version: '2020-01-01' }).eq('user_id', user.id),
      table().delete().eq('user_id', user.id),
      table().delete().eq('user_id', other.id),
    ]);
    // 42501：沒有權限
    expect(results.map((result) => result.error?.code)).toEqual(Array(4).fill('42501'));
    expect(await storedConsents(user.id)).toHaveLength(1);
    expect(await storedConsents(other.id)).toHaveLength(1);
  });

  it('service role 也不能修改或刪除既有紀錄；刪除帳號時一併刪除', async () => {
    const target = await createTestUser();
    await callApi('POST /me/consents', { user: target, body: { consents: [current('terms')] } });
    const table = () => admin.from('user_consents');
    const results = await Promise.all([
      table().update({ version: '2020-01-01' }).eq('user_id', target.id),
      table().delete().eq('user_id', target.id),
    ]);
    expect(results.map((result) => result.error?.code)).toEqual(['42501', '42501']);

    await target.cleanup();
    expect(await storedConsents(target.id)).toEqual([]);
  });
});
