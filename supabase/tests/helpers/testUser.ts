// npm run test:db 的共用工具：每個測試建立自己的測試帳號，結束時刪除。
// 共用的 dev 專案上不假設資料庫是空的，斷言只看自己帳號的資料。
import { randomUUID } from 'node:crypto';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { randomTestIp } from './ip.ts';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `缺少 ${name}：請把 .env.test.example 複製成 .env.test.local 並填入 dev 專案的值`,
    );
  }
  return value;
}

const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } };

/** 用 service role 連線，能略過 RLS；只用來準備資料與清除，不拿來驗證權限 */
export function createAdminClient(): SupabaseClient {
  return createClient(
    requireEnv('SUPABASE_URL'),
    requireEnv('SUPABASE_SERVICE_ROLE_KEY'),
    clientOptions,
  );
}

/** 用前端金鑰（anon key）連線，和瀏覽器走同一條路徑 */
export function createAnonClient(): SupabaseClient {
  return createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_ANON_KEY'), clientOptions);
}

export interface TestUser {
  id: string;
  email: string;
  /** 隨機產生的密碼，只在測試中使用 */
  password: string;
  /** 已用前端金鑰登入這個帳號的 client */
  client: SupabaseClient;
  /** 刪除帳號；資料表的外鍵會連帶刪除這個帳號的所有資料 */
  cleanup: () => Promise<void>;
}

/** password：要和規格範例的密碼一致時指定；預設隨機產生 */
export async function createTestUser(options: { password?: string } = {}): Promise<TestUser> {
  const admin = createAdminClient();
  const email = `test-${randomUUID()}@example.com`;
  const password = options.password ?? randomUUID();

  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;
  const id = created.data.user.id;

  const cleanup = async () => {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw error;
  };

  // 有 secret key 時以隨機 IP 登入，測試帳號不佔用這台電腦的 Auth 頻率限制額度
  const secretKey = process.env.AUTH_SECRET_KEY;
  const signInClient = secretKey
    ? createClient(requireEnv('SUPABASE_URL'), secretKey, {
        ...clientOptions,
        global: { headers: { 'sb-forwarded-for': randomTestIp() } },
      })
    : createAnonClient();
  const signedIn = await signInClient.auth.signInWithPassword({ email, password });
  if (signedIn.error) {
    await cleanup();
    throw signedIn.error;
  }

  // 之後的查詢一律用前端金鑰加這個帳號的 session，和瀏覽器走同一條路徑
  const client = createAnonClient();
  const { error: sessionError } = await client.auth.setSession(signedIn.data.session);
  if (sessionError) {
    await cleanup();
    throw sessionError;
  }

  return { id, email, password, client, cleanup };
}
