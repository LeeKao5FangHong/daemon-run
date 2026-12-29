// 部署後的冒煙測試（21-supabase-schema 任務 13.2）：經由轉發（預設為 npm run dev 的 Vite proxy）
// 依序呼叫註冊、登入、目前使用者、新增手動紀錄、列表、登出，最後用 service role 刪除測試帳號。
//
//   npm run dev            # 另一個終端機，.env.development.local 要有 API_PROXY_TARGET
//   npm run smoke:api      # 或 npm run smoke:api -- https://<部署網址>
//
// 需要 .env.test.local 的 SUPABASE_URL、SUPABASE_SERVICE_ROLE_KEY（只用來刪除測試帳號）。
//
// 註冊要帶機器人驗證結果（NFR-AUTH-07）：送 SMOKE_CAPTCHA_TOKEN，預設 Cloudflare 的測試 token。
// 只在 TURNSTILE_SECRET_KEY 是測試 secret 的環境（verify 專案、本機）能通過；
// dev 專案用正式 secret，註冊會回 captcha_failed。
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';

import { createClient } from '@supabase/supabase-js';

process.loadEnvFile('.env.test.local');

const base = `${process.argv[2] ?? 'http://localhost:5173'}/api/v1`;
const headers: Record<string, string> = { 'X-Requested-With': 'daemon-run' };
let cookie = '';
let failed = false;

function report(line: string): void {
  process.stdout.write(`${line}
`);
}

/** 把回應的 Set-Cookie 存起來，模擬瀏覽器 */
function keepCookies(response: Response): void {
  const jar = new Map(
    cookie ? cookie.split('; ').map((pair) => pair.split('=') as [string, string]) : [],
  );
  for (const setCookie of response.headers.getSetCookie()) {
    const [name, value] = setCookie.split(';')[0]!.split('=') as [string, string];
    if (value) jar.set(name, value);
    else jar.delete(name);
  }
  cookie = [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
}

async function step(name: string, method: string, path: string, expected: number, body?: unknown) {
  const started = performance.now();
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...headers,
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const ms = Math.round(performance.now() - started);
  keepCookies(response);
  const text = await response.text();
  const ok = response.status === expected;
  if (!ok) failed = true;
  report(`${ok ? 'OK  ' : 'FAIL'} ${name}: ${response.status}（預期 ${expected}），${ms} ms`);
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}

const email = `smoke-${randomUUID()}@example.com`;
let userId: string | undefined;

try {
  const user = await step('註冊', 'POST', '/auth/signup', 201, {
    email,
    password: randomUUID(),
    nickname: '冒煙測試',
    captchaToken: process.env.SMOKE_CAPTCHA_TOKEN ?? 'XXXX.DUMMY.TOKEN.XXXX',
    weightKg: 60,
    timezone: 'Asia/Taipei',
  });
  userId = user.id as string | undefined;
  await step('目前使用者', 'GET', '/auth/session', 200);
  const created = await step('新增手動紀錄', 'POST', '/activities/manual', 200, {
    type: 'walk',
    startedAt: Date.now() - 3_600_000,
    elapsedSec: 1800,
  });
  const list = await step('紀錄列表', 'GET', '/activities', 200);
  const items = (list.items ?? []) as { id: string }[];
  if (!items.some((item) => item.id === created.activityId)) {
    failed = true;
    report('FAIL 列表沒有剛新增的紀錄');
  }
  await step('文件', 'GET', '/openapi.json', 200);
  await step('登出', 'POST', '/auth/logout', 204);
  await step('登出後讀取', 'GET', '/activities', 401);
} finally {
  if (userId) {
    const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
    const { error } = await admin.auth.admin.deleteUser(userId);
    report(error ? `FAIL 刪除測試帳號：${error.message}` : 'OK   已刪除測試帳號');
  }
}

process.exitCode = failed ? 1 : 0;
