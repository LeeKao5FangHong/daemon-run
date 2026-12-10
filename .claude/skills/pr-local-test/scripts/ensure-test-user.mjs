// 確保指定的 Supabase 專案有一個可登入的測試帳號（含 profiles 資料），印出帳密 JSON。
// 用法：node <本檔> <env 檔> <帳密檔>
//   env 檔：要有 SUPABASE_URL 與 SUPABASE_SERVICE_ROLE_KEY（例如 .env.verify.local、.env.localdb.local）
//   帳密檔：例如 .test-user.verify.local；檔案裡的帳號還能登入就重用，否則建立新帳號並覆寫
// 只用 Node 內建模組，不依賴專案的 node_modules。
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const [envPath, credsPath] = process.argv.slice(2);
if (!envPath || !credsPath) {
  console.error('用法：node ensure-test-user.mjs <env 檔> <帳密檔>');
  process.exit(2);
}

function readEnvFile(path) {
  return Object.fromEntries(
    readFileSync(path, 'utf8')
      .split(/\r?\n/)
      .filter((line) => /^[A-Z_][A-Z0-9_]*=/.test(line))
      .map((line) => {
        const at = line.indexOf('=');
        return [
          line.slice(0, at),
          line
            .slice(at + 1)
            .trim()
            .replace(/^"(.*)"$/, '$1'),
        ];
      }),
  );
}

const env = readEnvFile(envPath);
const url = env.SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error(`${envPath} 缺少 SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY`);
  process.exit(2);
}
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

async function canLogIn({ email, password }) {
  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return res.ok;
}

if (existsSync(credsPath)) {
  const saved = readEnvFile(credsPath);
  const creds = { email: saved.TEST_USER_EMAIL, password: saved.TEST_USER_PASSWORD };
  if (creds.email && creds.password && (await canLogIn(creds))) {
    process.stdout.write(`${JSON.stringify({ ...creds, reused: true })}\n`);
    process.exit(0);
  }
}

// 專案被重設過或第一次使用：建立已驗證的帳號，再補上註冊時會建立的 profiles 資料
const email = `local-test-${randomUUID().slice(0, 8)}@example.com`;
const password = randomUUID();
const created = await fetch(`${url}/auth/v1/admin/users`, {
  method: 'POST',
  headers,
  body: JSON.stringify({ email, password, email_confirm: true }),
});
const user = await created.json();
if (!created.ok) {
  console.error('建立帳號失敗：', JSON.stringify(user));
  process.exit(1);
}
// 會員規格改版（20261208010000）後多了性別、身高；比較舊的 PR 分支沒有這兩欄，寫入失敗時改用舊欄位
const baseProfile = { id: user.id, nickname: '本機測試', weight_kg: 65, timezone: 'Asia/Taipei' };
const insertProfile = (body) =>
  fetch(`${url}/rest/v1/profiles`, { method: 'POST', headers, body: JSON.stringify(body) });
let profile = await insertProfile({ ...baseProfile, gender: 'undisclosed', height_cm: 170 });
let errorText = profile.ok ? '' : await profile.text();
// PGRST204：資料表沒有這個欄位
if (!profile.ok && errorText.includes('PGRST204')) {
  profile = await insertProfile(baseProfile);
  errorText = profile.ok ? '' : await profile.text();
}
if (!profile.ok) {
  console.error('建立 profiles 資料失敗：', errorText);
  await fetch(`${url}/auth/v1/admin/users/${user.id}`, { method: 'DELETE', headers });
  process.exit(1);
}
writeFileSync(
  credsPath,
  `TEST_USER_EMAIL=${email}\nTEST_USER_PASSWORD=${password}\nTEST_USER_ID=${user.id}\n`,
);
process.stdout.write(`${JSON.stringify({ email, password, reused: false })}\n`);
