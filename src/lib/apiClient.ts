// 呼叫 /api/v1 的唯一入口（react-patterns.md「API 與資料取得」）。各功能的 api.http.ts 透過這裡發請求。
// - 登入憑證在 HttpOnly Cookie，由瀏覽器自動帶上；前端不處理 token（NFR-AUTH-04）。
// - 每個請求都帶 X-Requested-With，API 用它擋下跨站請求。
// - 失敗一律丟出 ApiError；傳入 schema 時用 Zod 驗證回應。
import type { z } from 'zod';

import { ApiError, fromFunctionResponse } from './apiError';

// App（Capacitor）的頁面從手機本機載入、不在網站上，要用完整網址呼叫 API（#241）。
// 網頁版不設定，維持同源的相對路徑，由部署平台轉發
const API_ORIGIN = String(import.meta.env.VITE_API_ORIGIN ?? '').replace(/\/+$/, '');
export const API_BASE_PATH = `${API_ORIGIN}/api/v1`;
// 跨來源時要 include 才會帶 Cookie；App 開啟 CapacitorHttp 後請求改走原生 HTTP，Cookie 由原生處理
const CREDENTIALS: RequestCredentials = API_ORIGIN ? 'include' : 'same-origin';
const CSRF_HEADERS = { 'X-Requested-With': 'daemon-run' } as const;
// App 的請求走原生 HTTP，不會有瀏覽器帶的 Origin；後端依 Origin 決定驗證信的連結回到哪個網站
// （supabase/functions/api/session.ts requestOriginOf），沒有時會用 Supabase 的 site_url。
// 帶上 API 所在的網站，連結才會指向 App Links 的網域、在手機上開啟 App（#238）。網頁版由瀏覽器自己帶 Origin。
// 不能直接帶 Origin：Capacitor 的 fetch 會先建瀏覽器的 Request，Origin 是不能自訂的標頭，會被丟掉
const ORIGIN_HEADERS: Record<string, string> = API_ORIGIN
  ? { 'X-Client-Origin': new URL(API_ORIGIN).origin }
  : {};

type QueryValue = string | number | boolean | null | undefined;

export interface RequestOptions<T> {
  query?: Record<string, QueryValue>;
  /** 物件以 JSON 送出；FormData 以 multipart 送出 */
  body?: unknown;
  /** 驗證並推導回應型別；不傳時回傳未驗證的 JSON */
  schema?: z.ZodType<T>;
  signal?: AbortSignal;
}

function buildUrl(path: string, query: Record<string, QueryValue> = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) params.set(key, String(value));
  }
  const search = params.toString();
  return `${API_BASE_PATH}${path}${search ? `?${search}` : ''}`;
}

export async function apiRequest<T = unknown>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  { query, body, schema, signal }: RequestOptions<T> = {},
): Promise<T> {
  const isForm = body instanceof FormData;
  const init: RequestInit = {
    method,
    credentials: CREDENTIALS,
    headers: {
      ...CSRF_HEADERS,
      ...ORIGIN_HEADERS,
      ...(body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}),
    },
    signal,
  };
  if (body !== undefined) init.body = isForm ? body : JSON.stringify(body);

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), init);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(0, 'network');
  }

  if (!response.ok) throw await fromFunctionResponse(response);
  if (response.status === 204 || response.status === 202) return undefined as T;

  const data: unknown = await response.json();
  if (!schema) return data as T;
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new ApiError(response.status, 'unknown');
  return parsed.data;
}

// 網站自己的靜態檔（例如音檔），不是 API：不帶 API 的標頭，也不解析內容
export async function fetchAsset(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new ApiError(response.status, 'unknown');
  return response.arrayBuffer();
}

export const apiClient = {
  get: <T>(path: string, options?: RequestOptions<T>) => apiRequest<T>('GET', path, options),
  post: <T>(path: string, options?: RequestOptions<T>) => apiRequest<T>('POST', path, options),
  put: <T>(path: string, options?: RequestOptions<T>) => apiRequest<T>('PUT', path, options),
  patch: <T>(path: string, options?: RequestOptions<T>) => apiRequest<T>('PATCH', path, options),
  delete: <T>(path: string, options?: RequestOptions<T>) => apiRequest<T>('DELETE', path, options),
};
