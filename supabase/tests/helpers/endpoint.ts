// 在 Node 直接執行端點的處理函式，連 dev 專案；與部署後的 Edge Function 走同一段程式（index.ts 只是包裝）
import {
  handleRequest,
  passwordVerifier,
  type RequestContext,
} from '../../functions/_shared/http.ts';
import { createAdminClient, type TestUser } from './testUser.ts';

export interface EndpointResult<T> {
  status: number;
  body: T;
}

export async function callEndpoint<T = Record<string, unknown>>(
  handler: (context: RequestContext) => Promise<unknown>,
  user: TestUser | null,
  body: string | FormData | Blob | Record<string, unknown>,
  headers: Record<string, string> = {},
): Promise<EndpointResult<T>> {
  const token = user ? (await user.client.auth.getSession()).data.session?.access_token : undefined;
  const isRaw = typeof body === 'string' || body instanceof FormData || body instanceof Blob;
  const request = new Request('http://localhost/functions/v1/endpoint', {
    method: 'POST',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(isRaw ? {} : { 'Content-Type': 'application/json' }),
      ...headers,
    },
    body: isRaw ? body : JSON.stringify(body),
  });
  const response = await handleRequest(
    request,
    {
      admin: createAdminClient(),
      verifyPassword: passwordVerifier(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!),
    },
    handler,
  );
  return { status: response.status, body: (await response.json()) as T };
}

/** 該使用者的紀錄數（含隱藏與已刪除） */
export async function countActivities(userId: string): Promise<number> {
  const { count, error } = await createAdminClient()
    .from('activities')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId);
  if (error) throw error;
  return count ?? 0;
}
