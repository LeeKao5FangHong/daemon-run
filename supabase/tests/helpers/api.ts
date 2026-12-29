// 在 Node 直接呼叫 api 函式的 Hono app（app.request），連 dev 專案；與部署後走同一段程式（index.ts 只是包裝）。
import { createApp } from '../../functions/api/app.ts';
import type { CaptchaVerifier } from '../../functions/api/captcha.ts';
import { createDeps, type ApiDeps, type AuthMail } from '../../functions/api/deps.ts';
import type { EmailSender, OutgoingEmail } from '../../functions/_shared/email/sender.ts';
import { EndpointError } from '../../functions/_shared/errors.ts';
import { randomTestIp } from './ip.ts';
import { createAdminClient, type TestUser } from './testUser.ts';

/**
 * 會寄信的操作改成記錄呼叫，不寄出真的信（Supabase 內建寄信服務有每小時上限，也只寄得到專案成員）。
 * 以 admin API 的 generateLink 建立帳號或產生 token，不會寄信；測試用記下的 token 與驗證碼完成流程
 * （64-align-member-api design.md「寄信操作集中在 AuthMail，test:db 不寄真的信」）。
 */
export const sentMail = {
  /** 驗證信：信箱、連結中的 token_hash，以及連結要回到的前端 origin（沒有時為 undefined，連結用 site_url） */
  verifications: [] as { email: string; tokenHash: string; redirectTo?: string }[],
  /** 驗證碼信：只有已註冊的信箱會有 */
  resetCodes: [] as { email: string; code: string }[],
  clear() {
    this.verifications.length = 0;
    this.resetCodes.length = 0;
  },
  /** 最近一次寄給這個信箱的驗證信 token */
  lastVerification(email: string): string | undefined {
    return this.verifications.findLast((mail) => mail.email === email.toLowerCase())?.tokenHash;
  },
  /** 最近一次寄給這個信箱的驗證碼 */
  lastResetCode(email: string): string | undefined {
    return this.resetCodes.findLast((mail) => mail.email === email.toLowerCase())?.code;
  },
};

const testAdmin = createAdminClient();

const recordingMail: AuthMail = {
  async signUp({ email, password, nickname }, _clientIp, redirectTo) {
    const { data, error } = await testAdmin.auth.admin.generateLink({
      type: 'signup',
      email,
      password,
      options: { data: { nickname } },
    });
    if (error) {
      if (error.code === 'weak_password' || error.code === 'validation_failed') {
        throw new EndpointError('invalid_request');
      }
      throw error;
    }
    sentMail.verifications.push({
      email: email.toLowerCase(),
      tokenHash: data.properties.hashed_token,
      redirectTo,
    });
  },
  async resendSignup(email, _clientIp, redirectTo) {
    // 未驗證的帳號用 magiclink 產生新的 token；驗證時同樣以 type email 驗證並完成信箱驗證
    const { data, error } = await testAdmin.auth.admin.generateLink({ type: 'magiclink', email });
    if (error) throw error;
    sentMail.verifications.push({
      email: email.toLowerCase(),
      tokenHash: data.properties.hashed_token,
      redirectTo,
    });
  },
  async sendPasswordResetCode(email) {
    const { data, error } = await testAdmin.auth.admin.generateLink({ type: 'recovery', email });
    // 未註冊的信箱：Supabase 不寄信，這裡也不記錄
    if (error) return;
    sentMail.resetCodes.push({ email: email.toLowerCase(), code: data.properties.email_otp });
  },
};

/** 通知信（帳號安全等，#40）也只記錄不寄 */
export const sentEmails = {
  items: [] as OutgoingEmail[],
  clear() {
    this.items.length = 0;
  },
  /** 寄給這個信箱、種類為 tag 的信 */
  to(email: string, tag?: string): OutgoingEmail[] {
    return this.items.filter(
      (item) => item.to.toLowerCase() === email.toLowerCase() && (!tag || item.tag === tag),
    );
  },
};

const recordingEmail: EmailSender = {
  async send(email) {
    sentEmails.items.push(email);
  },
};

/**
 * 機器人驗證的假實作（NFR-AUTH-07）：不連 Cloudflare，只有 TEST_CAPTCHA_TOKEN 通過。
 * 會呼叫註冊、重寄、登入、忘記密碼 API 的測試要帶 captcha（215-abuse-protection 任務 2.2）。
 */
export const TEST_CAPTCHA_TOKEN = 'test-captcha-pass';
export const captcha = { captchaToken: TEST_CAPTCHA_TOKEN };

const testCaptcha: CaptchaVerifier = {
  async verify(token) {
    return token === TEST_CAPTCHA_TOKEN;
  },
};

export function createTestDeps(mail: AuthMail = recordingMail): ApiDeps {
  return {
    ...createDeps({ get: (name) => process.env[name] }),
    mail,
    email: recordingEmail,
    captcha: testCaptcha,
    // 頻率限制（NFR-COM-13）調高到不影響其他測試；rateLimit.test.ts 另建低上限的 app
    rateLimits: { read: 100_000, write: 100_000, heavy: 100_000 },
    appUrl: 'https://app.example.com',
  };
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
  /** 改用這個 app（例如上限較低的頻率限制測試）；預設為共用的 api */
  app?: ReturnType<typeof createApp>;
}

/** route 例如 'POST /activities/manual'；路徑不含 /api/v1 */
export async function callApi<T = Record<string, unknown>>(
  route: string,
  { user, body, headers = {}, app = api }: CallOptions = {},
): Promise<ApiResult<T>> {
  const [method, path] = route.split(' ') as [string, string];
  const token = user ? (await user.client.auth.getSession()).data.session?.access_token : undefined;
  const isForm = body instanceof FormData;
  const response = await app.request(`/api/v1${path}`, {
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
