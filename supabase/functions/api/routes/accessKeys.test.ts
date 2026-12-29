// 個人存取金鑰（#247；規格沒有，皆為暫定）。不連網路：資料庫與 Supabase Auth 換成記憶體裡的假實作；
// 真實資料庫的 RLS 與欄位權限在 supabase/tests/accessKeys.test.ts。
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { notifyAccountSecurity } from '../../_shared/accountSecurity.ts';
import { logOnlySender } from '../../_shared/email/sender.ts';
import { createApp } from '../app.ts';
import type { ApiDeps } from '../deps.ts';
import { maskIp } from '../services/accessKeyLogs.ts';
import { resetAccessKeyRateLimit } from '../services/accessKeyRateLimit.ts';
import { forgetAccessKeyToken, hashAccessKey } from '../services/accessKeys.ts';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_USER_ID = '22222222-2222-4222-8222-222222222222';
const JWT = 'eyJ.user-token.sig';

interface Row {
  id: string;
  user_id: string;
  name: string;
  prefix: string;
  key_hash: string;
  created_at: string;
  expires_at: string | null;
  last_used_at: string | null;
  scopes: string[];
}

interface LogRow {
  id: number;
  key_id: string;
  user_id: string;
  at: string;
  method: string;
  path: string;
  status: number;
  ip_hint: string | null;
}

/** 記憶體裡的 access_key_logs，由 record_access_key_call 寫入 */
let logRows: LogRow[] = [];
let failLogWrites = false;

/** 記憶體裡的 access_keys 資料表，支援 api 用到的查詢；別的資料表一律回傳空陣列 */
function fakeDatabase(rows: Row[], { rls }: { rls: string | null }) {
  const calls: { table: string; op: string }[] = [];
  function from(table: string) {
    let op = 'select';
    let patch: Record<string, unknown> = {};
    let head = false;
    const filters: [string, unknown][] = [];
    let descending = false;
    let max = Infinity;
    const visible = () => {
      const source = (table === 'access_keys'
        ? rows
        : table === 'access_key_logs'
          ? logRows
          : []) as unknown as Record<string, unknown>[];
      const matched = source.filter(
        (row) =>
          (rls === null || row.user_id === rls) &&
          filters.every(([column, value]) => row[column] === value),
      );
      return (descending ? matched.toReversed() : matched).slice(0, max);
    };
    const run = () => {
      calls.push({ table, op });
      if (op === 'insert') {
        const row = {
          id: crypto.randomUUID(),
          created_at: new Date().toISOString(),
          last_used_at: null,
          expires_at: null,
          scopes: ['records', 'trends', 'tags'],
          ...patch,
        } as Row;
        rows.push(row);
        return { data: row, error: null };
      }
      const matched = visible();
      if (op === 'update') {
        for (const row of matched) Object.assign(row, patch);
        return { data: null, error: null };
      }
      if (op === 'delete') {
        for (const row of matched) rows.splice(rows.indexOf(row as unknown as Row), 1);
        return { data: matched, error: null };
      }
      return { data: head ? null : matched, count: matched.length, error: null };
    };
    const builder: Record<string, unknown> = {
      select(_columns?: string, options?: { head?: boolean }) {
        head = options?.head ?? false;
        return builder;
      },
      insert(value: Record<string, unknown>) {
        op = 'insert';
        patch = value;
        return builder;
      },
      update(value: Record<string, unknown>) {
        op = 'update';
        patch = value;
        return builder;
      },
      delete() {
        op = 'delete';
        return builder;
      },
      eq(column: string, value: unknown) {
        filters.push([column, value]);
        return builder;
      },
      order(_column: string, options?: { ascending?: boolean }) {
        descending = options?.ascending === false;
        return builder;
      },
      returns: () => builder,
      limit(count: number) {
        max = count;
        return builder;
      },
      or: () => builder,
      ilike: () => builder,
      maybeSingle: async () => {
        const { data, error } = run();
        return { data: (data as Row[] | null)?.[0] ?? null, error };
      },
      single: async () => {
        const { data, error } = run();
        return { data: Array.isArray(data) ? data[0] : data, error };
      },
      // oxlint-disable-next-line unicorn/no-thenable -- 模擬 Supabase 查詢物件：可 await
      then: (resolve: (value: unknown) => unknown) => resolve(run()),
    };
    return builder;
  }
  const rpc = async (name: string, args: Record<string, unknown>) => {
    if (name !== 'record_access_key_call') return { data: null, error: null };
    if (failLogWrites) return { data: null, error: { message: 'boom' } };
    logRows.push({
      id: logRows.length + 1,
      key_id: args.p_key_id as string,
      user_id: args.p_user_id as string,
      at: new Date().toISOString(),
      method: args.p_method as string,
      path: args.p_path as string,
      status: args.p_status as number,
      ip_hint: args.p_ip_hint as string | null,
    });
    return { data: null, error: null };
  };
  return { from, calls, rpc };
}

vi.mock('../../_shared/accountSecurity.ts', () => ({ notifyAccountSecurity: vi.fn() }));

const mocks = vi.hoisted(() => ({
  userDb: undefined as unknown,
  userClientTokens: [] as string[],
}));

vi.mock('../deps.ts', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  verifyPassword: async (_deps: unknown, _email: string, password: string) =>
    password === 'correct-password',
  createUserClient: (_deps: unknown, token: string) => {
    mocks.userClientTokens.push(token);
    return mocks.userDb;
  },
  createAuthClient: () => ({
    auth: {
      verifyOtp: async () => ({
        data: { session: { access_token: JWT, expires_at: Math.floor(Date.now() / 1000) + 3600 } },
        error: null,
      }),
    },
  }),
}));

let rows: Row[];
let app: ReturnType<typeof createApp>;
let getUser: Mock<(token: string) => Promise<unknown>>;

function setup() {
  rows = [];
  logRows = [];
  failLogWrites = false;
  const admin = {
    ...fakeDatabase(rows, { rls: null }),
    auth: {
      getUser: (token: string) => getUser(token),
      admin: {
        getUserById: async (id: string) => ({
          data: { user: { id, email: 'me@example.com', email_confirmed_at: '2026-01-01' } },
          error: null,
        }),
        generateLink: async () => ({
          data: { properties: { hashed_token: 'hashed' } },
          error: null,
        }),
      },
    },
  } as unknown as SupabaseClient;
  getUser = vi.fn(async (token: string): Promise<unknown> =>
    token === JWT || token === 'user-jwt'
      ? {
          data: { user: { id: USER_ID, email: 'me@example.com', email_confirmed_at: 'x' } },
          error: null,
        }
      : { data: { user: null }, error: new Error('bad') },
  );
  const deps = {
    url: 'http://127.0.0.1:1',
    anonKey: 'anon',
    admin,
    mail: {
      signUp: async () => undefined,
      resendSignup: async () => undefined,
      sendPasswordResetCode: async () => undefined,
    },
    email: logOnlySender,
    captcha: { verify: async () => true },
    rateLimits: { read: 1000, write: 1000, heavy: 1000 },
  } satisfies ApiDeps;
  // 使用者端的 client 受 RLS 限制：只看得到本人的金鑰
  mocks.userDb = fakeDatabase(rows, { rls: USER_ID });
  app = createApp(deps);
}

const json = (body: unknown) => JSON.stringify(body);
const asUser = {
  Authorization: 'Bearer user-jwt',
  'Content-Type': 'application/json',
};

async function createKey(input: Record<string, unknown> = { name: 'MCP' }) {
  const body = { password: 'correct-password', ...input };
  const response = await app.request('/api/v1/me/access-keys', {
    method: 'POST',
    headers: asUser,
    body: json(body),
  });
  return {
    response,
    body: (await response.json()) as { key: string; item: Record<string, unknown> },
  };
}

const withKey = (key: string, init: RequestInit = {}) => ({
  ...init,
  headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
});

beforeEach(() => {
  setup();
  resetAccessKeyRateLimit();
  vi.mocked(notifyAccountSecurity).mockClear();
  mocks.userClientTokens.length = 0;
});
afterEach(() => vi.restoreAllMocks());

describe('POST /me/access-keys', () => {
  it('回傳一次明文；資料庫只存雜湊，列表不含明文', async () => {
    const { response, body } = await createKey({ name: ' 筆電 MCP ', expiresInDays: 30 });

    expect(response.status).toBe(201);
    expect(body.key).toMatch(/^drk_[A-Za-z0-9_-]{43}$/);
    expect(body.item).toMatchObject({
      name: '筆電 MCP',
      prefix: body.key.slice(0, 10),
      lastUsedAt: null,
    });
    expect(body.item.expiresAt).toBeGreaterThan(Date.now() + 29 * 86_400_000);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.key_hash).toBe(await hashAccessKey(body.key));
    expect(JSON.stringify(rows)).not.toContain(body.key);

    const list = await app.request('/api/v1/me/access-keys', { headers: asUser });
    const text = await list.text();
    expect(list.status).toBe(200);
    expect(text).not.toContain(body.key);
    expect(text).not.toContain('key_hash');
    expect(text).not.toContain('keyHash');
  });

  it('沒帶期限預設 90 天；null 是不過期；其他天數被拒', async () => {
    const day = 86_400_000;
    const def = await createKey({ name: 'a' });
    expect(def.body.item.expiresAt as number).toBeGreaterThan(Date.now() + 89 * day);
    expect(def.body.item.expiresAt as number).toBeLessThan(Date.now() + 91 * day);
    const never = await createKey({ name: 'b', expiresInDays: null });
    expect(never.body.item.expiresAt).toBeNull();
    for (const days of [1, 3, 15, 60]) {
      const option = await createKey({ name: `d${days}`, expiresInDays: days });
      expect(option.response.status).toBe(201);
      expect(option.body.item.expiresAt as number).toBeGreaterThan(Date.now() + (days - 1) * day);
      expect(option.body.item.expiresAt as number).toBeLessThan(Date.now() + (days + 1) * day);
    }
    expect((await createKey({ name: 'c', expiresInDays: 7 })).response.status).toBe(400);
    expect((await createKey({ name: '   ' })).response.status).toBe(400);
    expect((await createKey({ name: 'x'.repeat(41) })).response.status).toBe(400);
  });

  it('每人最多 10 把', async () => {
    for (let i = 0; i < 10; i += 1) await createKey({ name: `k${i}` });
    const { response, body } = await createKey({ name: 'one more' });
    expect(response.status).toBe(409);
    expect(body).toEqual({ error: { code: 'access_key_limit_reached' } });
  });

  it('密碼錯誤回傳 invalid_password，不建立金鑰也不發通知', async () => {
    const { response, body } = await createKey({ name: 'x', password: 'wrong-password' });

    expect(response.status).toBe(401);
    expect(body).toEqual({ error: { code: 'invalid_password' } });
    expect(rows).toHaveLength(0);
    expect(notifyAccountSecurity).not.toHaveBeenCalled();
  });

  it('沒帶密碼被拒絕', async () => {
    const response = await app.request('/api/v1/me/access-keys', {
      method: 'POST',
      headers: asUser,
      body: json({ name: 'x' }),
    });

    expect(response.status).toBe(400);
    expect(rows).toHaveLength(0);
  });

  it('明文不會出現在任何日誌', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) =>
      vi.spyOn(console, level).mockImplementation(() => undefined),
    );
    const { body } = await createKey();
    await app.request('/api/v1/tags', withKey(body.key));
    await app.request('/api/v1/tags', withKey(body.key, { method: 'POST', body: '{}' }));
    await app.request('/api/v1/tags', withKey(`${body.key}x`));
    const logged = JSON.stringify(spies.flatMap((spy) => spy.mock.calls));
    expect(logged).not.toContain(body.key.slice(4));
    expect(logged).not.toContain('correct-password');
  });
});

describe('金鑰的可讀範圍（#250）', () => {
  it('沒帶 scopes 預設全部範圍，回應與列表都有 scopes', async () => {
    const { body } = await createKey({ name: 'all' });

    expect(body.item.scopes).toEqual(['records', 'trends', 'tags']);
    expect(rows[0]?.scopes).toEqual(['records', 'trends', 'tags']);
    const list = await app.request('/api/v1/me/access-keys', { headers: asUser });
    const listed = (await list.json()) as { items: { scopes: string[] }[] };
    expect(listed.items[0]?.scopes).toEqual(['records', 'trends', 'tags']);
  });

  it('可只勾選部分範圍', async () => {
    const { response, body } = await createKey({ name: 'x', scopes: ['trends'] });

    expect(response.status).toBe(201);
    expect(body.item.scopes).toEqual(['trends']);
    expect(rows[0]?.scopes).toEqual(['trends']);
  });

  it.each([
    ['空陣列', []],
    ['重複的範圍', ['tags', 'tags']],
    ['不存在的範圍', ['wallet']],
  ])('%s 被拒絕，不建立金鑰也不發通知', async (_label, scopes) => {
    const { response } = await createKey({ name: 'x', scopes });

    expect(response.status).toBe(400);
    expect(rows).toHaveLength(0);
    expect(notifyAccountSecurity).not.toHaveBeenCalled();
  });

  const PATHS = {
    records: [
      '/api/v1/activities',
      '/api/v1/activities/max-distance',
      `/api/v1/activities/${USER_ID}`,
    ],
    trends: [
      '/api/v1/trends/summary',
      '/api/v1/trends/weekly-kcal',
      '/api/v1/trends/personal-records',
    ],
    tags: ['/api/v1/tags'],
  } as const;

  it.each(['records', 'trends', 'tags'] as const)(
    '只有 %s 範圍的金鑰：範圍內不被擋，其他範圍回傳 access_key_forbidden',
    async (scope) => {
      const { body } = await createKey({ name: 'x', scopes: [scope] });
      mocks.userClientTokens.length = 0;

      for (const path of PATHS[scope]) {
        const allowed = await app.request(path, withKey(body.key));
        expect([401, 403]).not.toContain(allowed.status);
      }
      for (const other of ['records', 'trends', 'tags'] as const) {
        if (other === scope) continue;
        for (const path of PATHS[other]) {
          const response = await app.request(path, withKey(body.key));
          expect(response.status).toBe(403);
          expect(await response.json()).toEqual({ error: { code: 'access_key_forbidden' } });
        }
      }
    },
  );

  it('範圍外的請求在查任何資料前就被擋下', async () => {
    const { body } = await createKey({ name: 'x', scopes: ['tags'] });
    mocks.userClientTokens.length = 0;

    await app.request('/api/v1/activities', withKey(body.key));

    expect(mocks.userClientTokens).toEqual([]);
  });
});

describe('呼叫紀錄（#251）', () => {
  const lastLog = () => logRows.at(-1);

  it('成功的請求記一筆：方法、路徑、狀態碼與遮蔽後的來源', async () => {
    const { body } = await createKey();

    const response = await app.request('/api/v1/tags', {
      ...withKey(body.key),
      headers: {
        Authorization: `Bearer ${body.key}`,
        'X-Forwarded-For': '203.0.113.9',
      },
    });

    expect(response.status).toBe(200);
    expect(logRows).toHaveLength(1);
    expect(lastLog()).toMatchObject({
      key_id: rows[0]?.id,
      user_id: USER_ID,
      method: 'GET',
      path: '/tags',
      status: 200,
      ip_hint: '203.0.113.x',
    });
  });

  it('被擋（403）與太頻繁（429）也記', async () => {
    const { body } = await createKey();

    await app.request('/api/v1/wallet', withKey(body.key));
    expect(lastLog()).toMatchObject({ path: '/wallet', status: 403 });

    await app.request('/api/v1/tags', withKey(body.key, { method: 'POST', body: json({}) }));
    expect(lastLog()).toMatchObject({ method: 'POST', path: '/tags', status: 403 });

    logRows.length = 0;
    for (let i = 0; i < 60; i += 1) await app.request('/api/v1/tags', withKey(body.key));
    const limited = await app.request('/api/v1/tags', withKey(body.key));
    expect(limited.status).toBe(429);
    expect(lastLog()).toMatchObject({ status: 429 });
  });

  it('不存在、已過期與格式錯誤的金鑰找不到擁有者，不記', async () => {
    await app.request('/api/v1/tags', withKey(`drk_${'a'.repeat(43)}`));
    await app.request('/api/v1/tags', withKey('drk_short'));

    expect(logRows).toHaveLength(0);
  });

  it('不記查詢參數、請求內容與金鑰', async () => {
    const { body } = await createKey();

    await app.request('/api/v1/tags?search=very-secret', withKey(body.key));
    await app.request(
      '/api/v1/tags',
      withKey(body.key, { method: 'POST', body: json({ name: 'body-secret' }) }),
    );

    const stored = JSON.stringify(logRows);
    expect(stored).not.toContain('very-secret');
    expect(stored).not.toContain('body-secret');
    expect(stored).not.toContain(body.key.slice(4));
    expect(stored).not.toContain('Bearer');
  });

  it('寫入紀錄失敗不影響請求，也不會把金鑰印進日誌', async () => {
    const { body } = await createKey();
    failLogWrites = true;
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const response = await app.request('/api/v1/tags', withKey(body.key));

    expect(response.status).toBe(200);
    await vi.waitFor(() => expect(spy).toHaveBeenCalled());
    expect(JSON.stringify(spy.mock.calls)).not.toContain(body.key.slice(4));
  });

  it('GET /me/access-keys/{id}/logs：本人看得到，最新的在前', async () => {
    const { body } = await createKey();
    await app.request('/api/v1/tags', withKey(body.key));
    await app.request('/api/v1/wallet', withKey(body.key));

    const response = await app.request(`/api/v1/me/access-keys/${rows[0]?.id}/logs`, {
      headers: asUser,
    });

    expect(response.status).toBe(200);
    const { items } = (await response.json()) as { items: Record<string, unknown>[] };
    expect(items.map((item) => [item.path, item.status])).toEqual([
      ['/wallet', 403],
      ['/tags', 200],
    ]);
    expect(Object.keys(items[0] ?? {}).toSorted()).toEqual([
      'at',
      'ipHint',
      'method',
      'path',
      'status',
    ]);
  });

  it('看不到別人的金鑰紀錄（not_found）；金鑰本身不能讀紀錄', async () => {
    const otherId = '44444444-4444-4444-8444-444444444444';
    rows.push({
      id: otherId,
      user_id: OTHER_USER_ID,
      name: 'other',
      prefix: 'drk_abcdef',
      key_hash: 'b'.repeat(64),
      created_at: new Date().toISOString(),
      expires_at: null,
      last_used_at: null,
      scopes: ['records'],
    });
    logRows.push({
      id: 1,
      key_id: otherId,
      user_id: OTHER_USER_ID,
      at: new Date().toISOString(),
      method: 'GET',
      path: '/tags',
      status: 200,
      ip_hint: null,
    });

    const other = await app.request(`/api/v1/me/access-keys/${otherId}/logs`, { headers: asUser });
    expect(other.status).toBe(404);

    const { body } = await createKey();
    const viaKey = await app.request(
      `/api/v1/me/access-keys/${rows.at(-1)?.id}/logs`,
      withKey(body.key),
    );
    expect(viaKey.status).toBe(403);
  });

  it('金鑰 id 格式錯誤回傳 invalid_request', async () => {
    const response = await app.request('/api/v1/me/access-keys/not-a-uuid/logs', {
      headers: asUser,
    });

    expect(response.status).toBe(400);
  });
});

describe('maskIp', () => {
  it.each([
    ['203.0.113.9', '203.0.113.x'],
    ['2001:db8:85a3:8d3:1319:8a2e:370:7348', '2001:db8:85a3::x'],
    ['::1', '1::x'],
    ['not-an-ip', null],
    ['999.1.1.1; drop table', null],
    [undefined, null],
  ])('%s → %s', (ip, expected) => {
    expect(maskIp(ip)).toBe(expected);
  });
});

describe('撤銷金鑰的通知', () => {
  it('撤銷後發安全通知，內容只有名稱，沒有金鑰本身', async () => {
    const { body } = await createKey({ name: '筆電 MCP' });
    vi.mocked(notifyAccountSecurity).mockClear();

    const response = await app.request(`/api/v1/me/access-keys/${body.item.id}`, {
      method: 'DELETE',
      headers: asUser,
    });

    expect(response.status).toBe(204);
    expect(notifyAccountSecurity).toHaveBeenCalledTimes(1);
    const [, event] = vi.mocked(notifyAccountSecurity).mock.calls[0]!;
    expect(event).toMatchObject({
      userId: USER_ID,
      email: 'me@example.com',
      kind: 'access_key_revoked',
      keyName: '筆電 MCP',
    });
    expect(JSON.stringify(event)).not.toContain(body.key);
  });

  it('不存在或不是本人的金鑰撤銷失敗時不發通知', async () => {
    const missing = await app.request(
      '/api/v1/me/access-keys/33333333-3333-4333-8333-333333333333',
      {
        method: 'DELETE',
        headers: asUser,
      },
    );

    expect(missing.status).toBe(404);
    expect(notifyAccountSecurity).not.toHaveBeenCalled();
  });
});

describe('建立金鑰的通知', () => {
  it('建立後發安全通知，內容只有名稱與期限，沒有金鑰本身', async () => {
    const { body } = await createKey({ name: '筆電 MCP', expiresInDays: 30 });

    expect(notifyAccountSecurity).toHaveBeenCalledTimes(1);
    const [, event] = vi.mocked(notifyAccountSecurity).mock.calls[0]!;
    expect(event).toMatchObject({
      userId: USER_ID,
      email: 'me@example.com',
      kind: 'access_key_created',
      keyName: '筆電 MCP',
      keyExpiresAt: body.item.expiresAt,
    });
    expect(JSON.stringify(event)).not.toContain(body.key);
  });

  it('建立失敗（超過上限）時不發通知', async () => {
    for (let i = 0; i < 10; i += 1) await createKey({ name: `k${i}` });
    vi.mocked(notifyAccountSecurity).mockClear();

    await createKey({ name: 'one more' });

    expect(notifyAccountSecurity).not.toHaveBeenCalled();
  });
});

describe('速率限制', () => {
  it('每把金鑰每分鐘 60 次，超過回傳 rate_limited；換一把金鑰不受影響', async () => {
    const first = await createKey({ name: 'a' });
    const second = await createKey({ name: 'b' });

    for (let i = 0; i < 60; i += 1) {
      expect((await app.request('/api/v1/tags', withKey(first.body.key))).status).toBe(200);
    }
    const limited = await app.request('/api/v1/tags', withKey(first.body.key));

    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({ error: { code: 'rate_limited' } });
    expect((await app.request('/api/v1/tags', withKey(second.body.key))).status).toBe(200);
  });

  it('視窗滑過後恢復', async () => {
    const { allowAccessKeyRequest } = await import('../services/accessKeyRateLimit.ts');
    const now = Date.now();
    for (let i = 0; i < 60; i += 1) expect(allowAccessKeyRequest('k', now)).toBe(true);
    expect(allowAccessKeyRequest('k', now + 1000)).toBe(false);
    expect(allowAccessKeyRequest('k', now + 60_001)).toBe(true);
  });
});

describe('以金鑰呼叫', () => {
  it('GET 讀取端點成功，用的是金鑰擁有者的身分，並記錄最後使用時間', async () => {
    const { body } = await createKey();
    mocks.userClientTokens.length = 0;

    const response = await app.request('/api/v1/tags', withKey(body.key));

    expect(response.status).toBe(200);
    expect(mocks.userClientTokens).toEqual([JWT]);
    expect(rows[0]?.last_used_at).not.toBeNull();
  });

  it.each([
    ['POST', '/api/v1/tags'],
    ['PUT', '/api/v1/me/password'],
    ['PATCH', '/api/v1/me/profile'],
    ['DELETE', `/api/v1/tags/${USER_ID}`],
  ])('%s %s 一律拒絕，連請求內容都不看', async (method, path) => {
    const { body } = await createKey();
    mocks.userClientTokens.length = 0;

    const response = await app.request(
      path,
      withKey(body.key, { method, body: json({ name: 'x' }) }),
    );

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: { code: 'access_key_forbidden' } });
    expect(mocks.userClientTokens).toEqual([]);
  });

  it.each([
    '/api/v1/me/profile',
    '/api/v1/me/notification-prefs',
    '/api/v1/auth/session',
    '/api/v1/notifications',
    '/api/v1/badges',
    '/api/v1/friends',
    '/api/v1/friends/invite',
    '/api/v1/wallet',
    '/api/v1/character/look',
    '/api/v1/activities/deleted',
  ])('GET %s 不在金鑰可讀的範圍，回傳 access_key_forbidden', async (path) => {
    const { body } = await createKey();
    mocks.userClientTokens.length = 0;

    const response = await app.request(path, withKey(body.key));

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: { code: 'access_key_forbidden' } });
    expect(mocks.userClientTokens).toEqual([]);
  });

  it.each([
    '/api/v1/activities',
    '/api/v1/activities/max-distance',
    `/api/v1/activities/${USER_ID}`,
    '/api/v1/trends/summary',
    '/api/v1/trends/weekly-kcal',
    '/api/v1/trends/personal-records',
    '/api/v1/tags',
  ])('GET %s 在金鑰可讀的範圍，不會被擋在驗證這一關', async (path) => {
    const { body } = await createKey();

    const response = await app.request(path, withKey(body.key));

    expect([401, 403]).not.toContain(response.status);
  });

  it('不能用金鑰建立、列出或撤銷金鑰（含 GET）', async () => {
    const { body } = await createKey();
    const id = rows[0]!.id;

    const attempts = [
      app.request('/api/v1/me/access-keys', withKey(body.key)),
      app.request(
        '/api/v1/me/access-keys',
        withKey(body.key, { method: 'POST', body: json({ name: 'x' }) }),
      ),
      app.request(`/api/v1/me/access-keys/${id}`, withKey(body.key, { method: 'DELETE' })),
    ];
    for (const response of await Promise.all(attempts)) {
      expect(response.status).toBe(403);
      expect(await response.json()).toEqual({ error: { code: 'access_key_forbidden' } });
    }
    expect(rows).toHaveLength(1);
  });

  it('過期的金鑰回傳 unauthorized', async () => {
    const { body } = await createKey();
    rows[0]!.expires_at = new Date(Date.now() - 1000).toISOString();

    const response = await app.request('/api/v1/tags', withKey(body.key));

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: { code: 'unauthorized' } });
  });

  it('撤銷後立即失效', async () => {
    const { body } = await createKey();
    expect((await app.request('/api/v1/tags', withKey(body.key))).status).toBe(200);

    const revoke = await app.request(`/api/v1/me/access-keys/${rows[0]!.id}`, {
      method: 'DELETE',
      headers: asUser,
    });
    expect(revoke.status).toBe(204);

    const after = await app.request('/api/v1/tags', withKey(body.key));
    expect(after.status).toBe(401);
  });

  it('格式不對、不存在的金鑰回傳 unauthorized，不會被當成 Supabase 的 token', async () => {
    for (const key of ['drk_short', `drk_${'a'.repeat(43)}`]) {
      const response = await app.request('/api/v1/tags', withKey(key));
      expect(response.status).toBe(401);
    }
    expect(getUser).not.toHaveBeenCalled();
  });

  it('金鑰不能寫入的限制不影響一般的 Supabase token', async () => {
    const response = await app.request('/api/v1/tags', {
      method: 'POST',
      headers: asUser,
      body: json({ name: 'x' }),
    });
    expect(response.status).not.toBe(403);
  });
});

// 已隱藏的紀錄：金鑰一律讀不到（#247）。user 端的資料庫換成一個記錄查詢的假物件
const HIDDEN_ACTIVITY_ID = '22222222-2222-4222-8222-222222222222';

function activitiesDb() {
  const rpcArgs: Record<string, unknown>[] = [];
  const hiddenFilters: unknown[] = [];
  const hiddenRow = {
    id: HIDDEN_ACTIVITY_ID,
    version: 1,
    type: 'run',
    source: 'manual',
    started_at: '2026-12-01T00:00:00Z',
    ended_at: null,
    local_date: '2026-12-01',
    elapsed_sec: 60,
    moving_sec: 60,
    distance_m: 100,
    ascent_m: null,
    avg_speed_mps: null,
    kcal: 10,
    has_track: false,
    hidden: true,
    edited_at: null,
    note: null,
    title: 'hidden',
    mood: null,
    timezone: 'Asia/Taipei',
    descent_m: null,
    max_speed_mps: null,
    current_snapshot_id: null,
  };
  function builder(table: string) {
    let excludeHidden = false;
    const self: Record<string, unknown> = {
      select: () => self,
      is: () => self,
      neq: () => self,
      not: () => self,
      limit: () => self,
      order: () => self,
      returns: () => self,
      eq: (column: string, value: unknown) => {
        if (table === 'activities' && column === 'hidden') {
          hiddenFilters.push(value);
          excludeHidden = value === false;
        }
        return self;
      },
      maybeSingle: async () => ({ data: excludeHidden ? null : hiddenRow, error: null }),
      // oxlint-disable-next-line unicorn/no-thenable -- 模擬 Supabase 查詢物件：可 await
      then: (resolve: (value: unknown) => unknown) =>
        // 最長距離的查詢：只有隱藏的那筆時，排除隱藏後沒有資料
        resolve({
          data: table === 'activities' && !excludeHidden ? [{ distance_m: 100 }] : [],
          error: null,
        }),
    };
    return self;
  }
  return {
    db: {
      from: builder,
      rpc: async (name: string, args: Record<string, unknown>) => {
        if (name === 'list_activities') rpcArgs.push(args);
        return { data: [], error: null };
      },
    },
    rpcArgs,
    hiddenFilters,
  };
}

describe('金鑰讀不到已隱藏的紀錄', () => {
  it('列表帶 includeHidden=true 不報錯，但一律不含已隱藏', async () => {
    const { body } = await createKey();
    const fake = activitiesDb();
    mocks.userDb = fake.db;

    const response = await app.request('/api/v1/activities?includeHidden=true', withKey(body.key));

    expect(response.status).toBe(200);
    expect(fake.rpcArgs).toHaveLength(1);
    expect(fake.rpcArgs[0]?.p_include_hidden).toBe(false);
  });

  it('單筆詳情：已隱藏的紀錄回傳 not_found', async () => {
    const { body } = await createKey();
    const fake = activitiesDb();
    mocks.userDb = fake.db;

    const response = await app.request(
      `/api/v1/activities/${HIDDEN_ACTIVITY_ID}`,
      withKey(body.key),
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: { code: 'not_found' } });
    expect(fake.hiddenFilters).toEqual([false]);
  });

  it('最長距離：金鑰不含已隱藏的紀錄，一般登入的使用者照舊含', async () => {
    const { body } = await createKey();
    const fake = activitiesDb();
    mocks.userDb = fake.db;

    const asKey = await app.request('/api/v1/activities/max-distance', withKey(body.key));
    expect(asKey.status).toBe(200);
    expect(await asKey.json()).toEqual({ maxDistanceM: 0 });
    expect(fake.hiddenFilters).toEqual([false]);

    const asSignedIn = await app.request('/api/v1/activities/max-distance', { headers: asUser });
    expect(asSignedIn.status).toBe(200);
    expect(await asSignedIn.json()).toEqual({ maxDistanceM: 100 });
    expect(fake.hiddenFilters).toEqual([false]);
  });

  it('一般登入的使用者不受影響：includeHidden=true 照常包含，單筆讀得到隱藏的紀錄', async () => {
    const fake = activitiesDb();
    mocks.userDb = fake.db;

    const list = await app.request('/api/v1/activities?includeHidden=true', { headers: asUser });
    const detail = await app.request(`/api/v1/activities/${HIDDEN_ACTIVITY_ID}`, {
      headers: asUser,
    });

    expect(list.status).toBe(200);
    expect(fake.rpcArgs[0]?.p_include_hidden).toBe(true);
    expect(detail.status).toBe(200);
    expect(fake.hiddenFilters).toEqual([]);
  });
});

describe('DELETE /me/access-keys/{id}', () => {
  it('撤銷別人的金鑰回傳 not_found（RLS 看不到）', async () => {
    rows.push({
      id: '33333333-3333-4333-8333-333333333333',
      user_id: OTHER_USER_ID,
      name: 'other',
      prefix: 'drk_abcdef',
      key_hash: 'a'.repeat(64),
      created_at: new Date().toISOString(),
      expires_at: null,
      last_used_at: null,
      scopes: ['records', 'trends', 'tags'],
    });

    const response = await app.request(
      '/api/v1/me/access-keys/33333333-3333-4333-8333-333333333333',
      {
        method: 'DELETE',
        headers: asUser,
      },
    );

    expect(response.status).toBe(404);
    expect(rows).toHaveLength(1);
  });
});

afterEach(() => rows.forEach((row) => forgetAccessKeyToken(row.id)));
