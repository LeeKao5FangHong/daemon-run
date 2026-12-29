// api 函式需要的外部依賴：Supabase 的網址與金鑰、service role client。
// Edge Function 從 Deno.env 建立；test:db 從 process.env 建立，走同一段程式。
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { ecpayConfigOf, type EcpayConfig } from '../_shared/ecpay.ts';
import { createEmailSender, type EmailSender } from '../_shared/email/sender.ts';
import { dispatchPendingEmails, supabaseEmailQueue } from '../_shared/emailDispatch.ts';
import { EndpointError } from '../_shared/errors.ts';
import {
  runAccessKeyExpiryReminders,
  supabaseAccessKeyExpiryStore,
} from '../_shared/accessKeyExpiry.ts';
import { runWeeklySummaries, supabaseWeeklySummaryStore } from '../_shared/weeklySummary.ts';
import { runWorkoutReminders } from '../_shared/workoutReminder.ts';
import { hostnamesOf, turnstileVerifier, type CaptchaVerifier } from './captcha.ts';
import { DEFAULT_RATE_LIMITS, type RateLimits } from './rateLimit.ts';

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
  /**
   * 我們自己寄的通知信（帳號安全、每週摘要；#40），經 Resend API 寄出。沒有 RESEND_API_KEY 時只記錄不寄；
   * test:db 換成記錄呼叫的版本。
   */
  email: EmailSender;
  /**
   * 機器人驗證（NFR-AUTH-07）：正式環境以 TURNSTILE_SECRET_KEY 向 Cloudflare Turnstile 確認；
   * test:db 換成不連外網的假實作。
   */
  captcha: CaptchaVerifier;
  /** 登入後 API 每分鐘的上限（NFR-COM-13）；test:db 的共用 app 調高，避免其他測試被擋 */
  rateLimits: RateLimits;
  /** 前端網址（APP_URL），通知信的按鈕連到這裡；沒設定時信中不放按鈕。綠界付款後也回到這裡 */
  appUrl?: string;
  /** 綠界全方位金流設定（ECPAY_*，#216）；缺少時不能建立鹹酥雞訂單 */
  ecpay?: EcpayConfig;
  /**
   * 新版 secret API key（sb_secret_ 開頭）。有設定時，呼叫 Supabase Auth 改用它並帶上使用者 IP（Sb-Forwarded-For），
   * 讓 Auth 的頻率限制依使用者 IP 計算，而不是全站共用 Edge Function 的 IP（design.md「Auth 頻率限制依使用者 IP 計算」）。
   * 舊的 anon、service_role key 不支援轉送 IP。
   */
  secretKey?: string;
  /**
   * 開發、驗證環境的測試工具（/test/*）是否開放：Edge Function secret ENABLE_TEST_ENDPOINTS 為 "true" 才開。
   * 正式環境不設，路由就不註冊。
   */
  testEndpoints?: boolean;
  /** 這個請求的使用者 IP；由 requestDeps 依請求填入 */
  clientIp?: string;
  /** 送出這個請求的前端 origin，驗證連結依它回到前端；由 requestDeps 依請求填入 */
  requestOrigin?: string;
  /** 這個請求的 User-Agent，帳號安全通知顯示裝置用；由 requestDeps 依請求填入 */
  userAgent?: string;
  /** 排程工作（POST /internal/jobs/*）；沒有設定 JOBS_SECRET 時為 undefined，路由一律回 401 */
  jobs?: JobsConfig;
}

/** pg_cron 呼叫的排程工作（40-notify-email-weekly-summary design.md「排程入口」） */
export interface JobsConfig {
  secret: string;
  /** 沒有 RESEND_API_KEY 或 APP_URL 時為 undefined：寄件佇列不跑，每週摘要照常建立 App 內通知 */
  dispatchEmails?: () => Promise<{ sent: number; failed: number }>;
  runWeeklySummaries(): Promise<{ created: number; emailLimited: number }>;
  runWorkoutReminders(): Promise<{ created: number }>;
  /** 個人存取金鑰到期前 3 天的 App 內提醒（#252） */
  runAccessKeyExpiryReminders(): Promise<{ created: number }>;
}

/**
 * 有 JOBS_SECRET 時開放排程路由。寄件佇列另外要有 RESEND_API_KEY 與 APP_URL：沒有 RESEND_API_KEY 時
 * deps.email 只記錄不寄，照常跑會把每週摘要信標成已寄出；APP_URL 是信中連結回到的前端網址。
 * 建立每週摘要（App 內通知）不需要這兩個，本機沒有寄信金鑰時也能看到 App 內摘要。
 */
export function createJobs(
  env: { get(name: string): string | undefined },
  { admin, email, appUrl }: { admin: SupabaseClient; email: EmailSender; appUrl?: string },
): JobsConfig | undefined {
  const secret = env.get('JOBS_SECRET');
  if (!secret) return undefined;
  const canSendEmail = Boolean(env.get('RESEND_API_KEY')) && Boolean(appUrl);
  return {
    secret,
    ...(canSendEmail && appUrl
      ? {
          dispatchEmails: () =>
            dispatchPendingEmails({ queue: supabaseEmailQueue(admin), sender: email, appUrl }),
        }
      : {}),
    runWeeklySummaries: () => runWeeklySummaries(supabaseWeeklySummaryStore(admin), Date.now()),
    runWorkoutReminders: () => runWorkoutReminders(admin, Date.now()),
    runAccessKeyExpiryReminders: () =>
      runAccessKeyExpiryReminders(supabaseAccessKeyExpiryStore(admin), Date.now()),
  };
}

/**
 * 會寄信的 Supabase Auth 操作（64-align-member-api design.md「寄信操作集中在 AuthMail，test:db 不寄真的信」）。
 * 頻率限制回傳 EndpointError('rate_limited')；密碼不符規則回傳 EndpointError('invalid_request')。
 */
export interface AuthMail {
  /**
   * 註冊第一步：建立未驗證的帳號、暱稱放進 user metadata，並寄驗證信（FR-AUTH-01、03）。
   * redirectTo 是前端 origin，驗證連結回到這裡；省略或不在允許清單內時用 site_url（AC-AUTH-06）。
   */
  signUp(input: SignUpInput, clientIp?: string, redirectTo?: string): Promise<void>;
  /** 重寄驗證信給未驗證的帳號（FR-AUTH-03）；redirectTo 同 signUp */
  resendSignup(email: string, clientIp?: string, redirectTo?: string): Promise<void>;
  /** 寄 6 位數驗證碼；Email 不存在時 Supabase 也回傳成功，不透露帳號是否存在（FR-AUTH-09） */
  sendPasswordResetCode(email: string, clientIp?: string): Promise<void>;
}

export interface SignUpInput {
  email: string;
  password: string;
  nickname: string;
}

const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } };

/**
 * 優先用 AUTH_SECRET_KEY（test:db 從 .env.test.local 讀）；沒有時用 Supabase 自動提供給 Edge Function 的
 * SUPABASE_SECRET_KEYS（JSON，名稱對應金鑰，通常是 {"default": "sb_secret_..."}），雲端就不必另外設定 secret。
 */
export function authSecretKey(env: { get(name: string): string | undefined }): string | undefined {
  const explicit = env.get('AUTH_SECRET_KEY');
  if (explicit) return explicit;
  const raw = env.get('SUPABASE_SECRET_KEYS');
  if (!raw) return undefined;
  try {
    const keys: unknown = JSON.parse(raw);
    if (!keys || typeof keys !== 'object') return undefined;
    const record = keys as Record<string, unknown>;
    const candidates = ['default' in record ? record.default : undefined, ...Object.values(record)];
    const key = candidates.find(
      (value) => typeof value === 'string' && value.startsWith('sb_secret_'),
    );
    return key as string | undefined;
  } catch {
    return undefined;
  }
}

export function createDeps(env: { get(name: string): string | undefined }): ApiDeps {
  const url = env.get('SUPABASE_URL');
  const anonKey = env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anonKey || !serviceRoleKey) {
    throw new Error('缺少 SUPABASE_URL、SUPABASE_ANON_KEY 或 SUPABASE_SERVICE_ROLE_KEY');
  }
  const admin = createClient(url, serviceRoleKey, clientOptions);
  const email = createEmailSender(env);
  const appUrl = appUrlOf(env);
  const deps: Omit<ApiDeps, 'mail'> = {
    url,
    anonKey,
    admin,
    email,
    appUrl,
    captcha: turnstileVerifier({
      secret: env.get('TURNSTILE_SECRET_KEY'),
      hostnames: hostnamesOf(env.get('TURNSTILE_HOSTNAMES')),
    }),
    rateLimits: DEFAULT_RATE_LIMITS,
    ecpay: ecpayConfigOf(env),
    secretKey: authSecretKey(env),
    testEndpoints: env.get('ENABLE_TEST_ENDPOINTS') === 'true',
    jobs: createJobs(env, { admin, email, appUrl }),
  };
  return { ...deps, mail: supabaseMail(deps) };
}

/** APP_URL 只接受 http、https 的網址，去掉結尾的斜線；格式不對時當作沒設定 */
export function appUrlOf(env: { get(name: string): string | undefined }): string | undefined {
  const raw = env.get('APP_URL');
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}

type AuthTarget = Pick<ApiDeps, 'url' | 'anonKey' | 'secretKey' | 'clientIp'>;

/** 呼叫 Supabase Auth 用的金鑰與標頭：有 secret key 與使用者 IP 時轉送 IP */
export function authRequestHeaders(target: AuthTarget): {
  key: string;
  headers: Record<string, string>;
} {
  if (!target.secretKey) return { key: target.anonKey, headers: {} };
  return {
    key: target.secretKey,
    headers: target.clientIp ? { 'sb-forwarded-for': target.clientIp } : {},
  };
}

export function supabaseMail(deps: Pick<ApiDeps, 'url' | 'anonKey' | 'secretKey'>): AuthMail {
  return {
    async signUp({ email, password, nickname }, clientIp, redirectTo) {
      const { error } = await createAuthClient({ ...deps, clientIp }).auth.signUp({
        email,
        password,
        options: { data: { nickname }, emailRedirectTo: redirectTo },
      });
      if (!error) return;
      if (error.status === 429) throw new EndpointError('rate_limited');
      if (error.code === 'weak_password' || error.code === 'validation_failed') {
        throw new EndpointError('invalid_request');
      }
      throw error;
    },
    async resendSignup(email, clientIp, redirectTo) {
      const { error } = await createAuthClient({ ...deps, clientIp }).auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: redirectTo },
      });
      if (!error) return;
      if (error.status === 429) throw new EndpointError('rate_limited');
      // 其他寄信失敗只記錄，回應與成功相同
      console.error('resend signup email failed', error.message);
    },
    async sendPasswordResetCode(email, clientIp) {
      const { error } = await createAuthClient({ ...deps, clientIp }).auth.resetPasswordForEmail(
        email,
      );
      // 寄信失敗（例如超過寄信上限）只記錄，不讓回應透露任何差異（NFR-AUTH-02）
      if (error) console.error('password reset code email failed', error.message);
    },
  };
}

/** 以前端金鑰建立、不保存 session 的 client，用來呼叫 Supabase Auth（登入、換新、重設密碼） */
export function createAuthClient(target: AuthTarget): SupabaseClient {
  const { key, headers } = authRequestHeaders(target);
  return createClient(target.url, key, { ...clientOptions, global: { headers } });
}

/** 以使用者的 access token 查詢：受 RLS 限制，只看得到本人的資料 */
export function createUserClient(deps: ApiDeps, accessToken: string): SupabaseClient {
  return createClient(deps.url, deps.anonKey, {
    ...clientOptions,
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}

/** 以前端金鑰登入一次確認密碼，立即撤銷這次的 session（FR-ACC-01、02、NFR-ACC-01） */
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
