// 端點共用的登入檢查與錯誤回應（21-supabase-schema design.md「端點錯誤格式統一」）。
// 每個 Edge Function 的 index.ts 只負責建立 client 與呼叫 handleRequest；處理邏輯寫成
// 不依賴 Deno 的函式，讓 Vitest 可以在 Node 直接連 dev 專案測試。
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ZodError } from 'zod';

import { EndpointError } from './errors.ts';

export interface EndpointContext {
  /** service role client：略過 RLS，處理邏輯必須自己限制在 userId 的資料 */
  admin: SupabaseClient;
  /** 以前端金鑰登入一次來確認密碼（FR-ACC-03）；不保留這次登入的 session */
  verifyPassword?: (email: string, password: string) => Promise<boolean>;
}

/** 用前端金鑰建立 verifyPassword */
export function passwordVerifier(url: string, anonKey: string) {
  return async (email: string, password: string): Promise<boolean> => {
    const client = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error || !data.session) return false;
    // 這次登入只用來確認密碼，立即撤銷這個 session
    await client.auth.signOut({ scope: 'local' });
    return true;
  };
}

export interface RequestContext extends EndpointContext {
  userId: string;
  /** 請求帶的 access token，給需要代表本人呼叫 Auth 的端點用 */
  accessToken: string;
  request: Request;
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export function errorResponse(error: EndpointError): Response {
  return jsonResponse({ error: { code: error.code } }, error.status);
}

async function requireUser(
  request: Request,
  admin: SupabaseClient,
): Promise<{ userId: string; accessToken: string }> {
  const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new EndpointError('unauthorized');
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) throw new EndpointError('unauthorized');
  return { userId: data.user.id, accessToken: token };
}

/** 讀 JSON 本文；格式錯誤回傳 invalid_request */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new EndpointError('invalid_request');
  }
}

/** 處理 CORS、登入檢查與錯誤格式，handler 回傳的值以 JSON 回應 */
export async function handleRequest(
  request: Request,
  context: EndpointContext,
  handler: (context: RequestContext) => Promise<unknown>,
): Promise<Response> {
  if (request.method === 'OPTIONS')
    return new Response(null, { status: 204, headers: corsHeaders });

  try {
    const user = await requireUser(request, context.admin);
    return jsonResponse(await handler({ ...context, ...user, request }));
  } catch (error) {
    if (error instanceof EndpointError) return errorResponse(error);
    if (error instanceof ZodError) return errorResponse(new EndpointError('invalid_request'));
    console.error(error);
    return jsonResponse({ error: { code: 'unknown' } }, 500);
  }
}

/** Edge Function 用：以平台提供的環境變數建立 service role client */
export function createEndpointContext(env: {
  get(name: string): string | undefined;
}): EndpointContext {
  const url = env.get('SUPABASE_URL');
  const serviceRoleKey = env.get('SUPABASE_SERVICE_ROLE_KEY');
  const anonKey = env.get('SUPABASE_ANON_KEY');
  if (!url || !serviceRoleKey || !anonKey) {
    throw new Error('缺少 SUPABASE_URL、SUPABASE_SERVICE_ROLE_KEY 或 SUPABASE_ANON_KEY');
  }
  return {
    admin: createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
    verifyPassword: passwordVerifier(url, anonKey),
  };
}
