// 原本 5 支端點的測試改走 /api/v1 的路由（21-supabase-schema 任務 10.1）。
// 名稱沿用原本的處理函式，請求本文也和原本相同；這裡把本文對應到新的路徑。
import { callApi } from './api.ts';
import { createAdminClient, type TestUser } from './testUser.ts';

type Body = Record<string, unknown> | FormData | string | Blob;

interface RouteCall {
  route: string;
  body?: Record<string, unknown> | FormData;
}

type Endpoint = (body: Body) => RouteCall;

function asObject(body: Body): Record<string, unknown> {
  if (typeof body !== 'object' || body instanceof FormData || body instanceof Blob) {
    throw new Error('這個端點的本文是 JSON 物件');
  }
  return body;
}

export const createManualActivity: Endpoint = (body) => ({
  route: 'POST /activities/manual',
  body: asObject(body),
});

export const importGpxActivity: Endpoint = (body) => {
  if (!(body instanceof FormData)) throw new Error('匯入 GPX 的本文是 FormData');
  return { route: 'POST /activities/import-gpx', body };
};

export const updateActivity: Endpoint = (body) => {
  const { activityId, ...rest } = asObject(body);
  return { route: `PATCH /activities/${String(activityId)}`, body: rest };
};

export const setActivityState: Endpoint = (body) => {
  const { activityId, action, ...rest } = asObject(body);
  return { route: `POST /activities/${String(activityId)}/${String(action)}`, body: rest };
};

export const requestAccountDeletion: Endpoint = (body) => ({
  route: 'POST /me/deletion',
  body: asObject(body),
});

export interface EndpointResult<T> {
  status: number;
  body: T;
}

export async function callEndpoint<T = Record<string, unknown>>(
  endpoint: Endpoint,
  user: TestUser | null,
  body: Body,
  headers: Record<string, string> = {},
): Promise<EndpointResult<T>> {
  const call = endpoint(body);
  const response = await callApi<T>(call.route, { user, body: call.body, headers });
  return { status: response.status, body: response.body };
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
