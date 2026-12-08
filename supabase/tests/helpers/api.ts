// 在 Node 直接呼叫 api 函式的 Hono app（app.request），連 dev 專案；與部署後走同一段程式（index.ts 只是包裝）。
import { createApp } from '../../functions/api/app.ts';
import { createDeps, type ApiDeps, type AuthMail } from '../../functions/api/deps.ts';
import { randomTestIp } from './ip.ts';
import type { TestUser } from './testUser.ts';

/** 會寄信的操作改成記錄呼叫，不寄出真的信（Supabase 內建寄信服務有每小時上限） */
export const sentMail = {
  passwordResets: [] as string[],
  emailChanges: [] as { accessToken: string; newEmail: string }[],
  clear() {
    this.passwordResets.length = 0;
    this.emailChanges.length = 0;
  },
};

const recordingMail: AuthMail = {
  async sendPasswordReset(email) {
    sentMail.passwordResets.push(email);
  },
  async requestEmailChange(accessToken, newEmail) {
    sentMail.emailChanges.push({ accessToken, newEmail });
  },
};

export function createTestDeps(mail: AuthMail = recordingMail): ApiDeps {
  return { ...createDeps({ get: (name) => process.env[name] }), mail };
}

export const api = createApp(createTestDeps());

export interface ApiResult<T> {
  status: number;
  body: T;
  headers: Headers;
}

export interface CallOptions {
  /** 以這個測試帳號目前的 access token 送 Bearer */
  user?: TestUser | null;
  body?: Record<string, unknown> | FormData;
  headers?: Record<string, string>;
}

/** route 例如 'POST /activities/manual'；路徑不含 /api/v1 */
export async function callApi<T = Record<string, unknown>>(
  route: string,
  { user, body, headers = {} }: CallOptions = {},
): Promise<ApiResult<T>> {
  const [method, path] = route.split(' ') as [string, string];
  const token = user ? (await user.client.auth.getSession()).data.session?.access_token : undefined;
  const isForm = body instanceof FormData;
  const response = await api.request(`/api/v1${path}`, {
    method,
    headers: {
      'X-Forwarded-For': randomTestIp(),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });
  const text = await response.text();
  const contentType = response.headers.get('Content-Type') ?? '';
  const parsed = contentType.includes('application/json') && text ? JSON.parse(text) : text;
  return { status: response.status, body: parsed as T, headers: response.headers };
}

/** 回應的 Set-Cookie 轉成下一個請求可用的 Cookie 標頭 */
export function cookieHeader(headers: Headers): string {
  return headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .filter((pair) => !pair.endsWith('='))
    .join('; ');
}
