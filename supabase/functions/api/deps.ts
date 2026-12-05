// api 函式需要的外部依賴：Supabase 的網址與金鑰、service role client。
// Edge Function 從 Deno.env 建立；test:db 從 process.env 建立，走同一段程式。
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { EndpointError } from '../_shared/errors.ts';

export interface ApiDeps {
  url: string;
  anonKey: string;
  /** service role client：略過 RLS，只用在需要後台權限的地方，查詢必須自己限制在 userId */
  admin: SupabaseClient;
  /**
   * 會寄信的 Supabase Auth 操作。test:db 換成記錄呼叫的假實作，避免寄出真的信
   * （Supabase 內建的寄信服務每小時只能寄少量信件）。
   */
  mail: AuthMail;
}

export interface AuthMail {
  /** 寄出重設密碼信；Email 不存在時 Supabase 也回傳成功，不透露帳號是否存在 */
  sendPasswordReset(email: string): Promise<void>;
  /** 以使用者身分申請修改 Email；新 Email 確認後才生效（FR-ACC-01） */
  requestEmailChange(accessToken: string, newEmail: string): Promise<void>;
}

const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } };

export function createDeps(env: { get(name: string): string | undefined }): ApiDeps {
  const url = env.get('SUPABASE_URL');
  const anonKey = env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anonKey || !serviceRoleKey) {
    throw new Error('缺少 SUPABASE_URL、SUPABASE_ANON_KEY 或 SUPABASE_SERVICE_ROLE_KEY');
  }
  const deps: Omit<ApiDeps, 'mail'> = {
    url,
    anonKey,
    admin: createClient(url, serviceRoleKey, clientOptions),
  };
  return { ...deps, mail: supabaseMail(deps) };
}

/** 修改 Email 時 Supabase 回傳的錯誤 */
export class EmailChangeError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.name = 'EmailChangeError';
    this.code = code;
  }
}

export function supabaseMail(deps: Pick<ApiDeps, 'url' | 'anonKey'>): AuthMail {
  return {
    async sendPasswordReset(email) {
      const { error } = await createAuthClient(deps).auth.resetPasswordForEmail(email);
      // 寄信失敗（例如超過寄信上限）只記錄，不讓回應透露任何差異（NFR-AUTH-02）
      if (error) console.error('password reset email failed', error.message);
    },
    async requestEmailChange(accessToken, newEmail) {
      // supabase-js 的 updateUser 需要完整 session；這裡只有 access token，直接呼叫 Auth 的 REST API
      const response = await fetch(`${deps.url}/auth/v1/user`, {
        method: 'PUT',
        headers: {
          apikey: deps.anonKey,
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: newEmail }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error_code?: string };
        throw new EmailChangeError(body.error_code ?? `http_${response.status}`);
      }
    },
  };
}

/** 以前端金鑰建立、不保存 session 的 client，用來呼叫 Supabase Auth（登入、換新、重設密碼） */
export function createAuthClient(deps: Pick<ApiDeps, 'url' | 'anonKey'>): SupabaseClient {
  return createClient(deps.url, deps.anonKey, clientOptions);
}

/** 以使用者的 access token 查詢：受 RLS 限制，只看得到本人的資料 */
export function createUserClient(deps: ApiDeps, accessToken: string): SupabaseClient {
  return createClient(deps.url, deps.anonKey, {
    ...clientOptions,
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}

/** 以前端金鑰登入一次確認密碼，立即撤銷這次的 session（FR-ACC-01..03） */
export async function verifyPassword(
  deps: ApiDeps,
  email: string,
  password: string,
): Promise<boolean> {
  const client = createAuthClient(deps);
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  // 頻率限制不是密碼錯誤，不能回傳 invalid_password
  if (error?.status === 429) throw new EndpointError('rate_limited');
  if (error || !data.session) return false;
  await client.auth.signOut({ scope: 'local' });
  return true;
}
