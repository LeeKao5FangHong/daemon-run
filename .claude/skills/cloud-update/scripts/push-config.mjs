// 推送 supabase/config.toml 到雲端專案；設定用到 env(RESEND_API_KEY)、env(SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET) 時，先從 .env.cloud.local 讀金鑰。
// 用法：node <本檔> <project ref> <部署來源資料夾> [--yes] [--check]
//   在 repo 根目錄執行（要用這裡的 node_modules 裡的 supabase CLI）
//   --check：只檢查金鑰找不找得到、格式對不對，不推送
// 金鑰來源依序：這個 shell 的同名環境變數 → 目前 checkout 的 .env.cloud.local → 主要 checkout 的 .env.cloud.local
// 金鑰只放進子程序的環境變數，不出現在指令列，也不會印出來。找不到金鑰時不推送：推送會把 SMTP 密碼、Google 登入密鑰清空。
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const [ref, src] = args.filter((a) => !a.startsWith('--'));
const yes = args.includes('--yes');
const checkOnly = args.includes('--check');
if (!/^[a-z]{20}$/.test(ref ?? '') || !src) {
  console.error('用法：node push-config.mjs <project ref> <部署來源資料夾> [--yes] [--check]');
  process.exit(2);
}

// config.toml 裡寫成 env(名稱) 的金鑰；prefix 是格式檢查（沒有就只檢查有值）
const KEYS = [
  { name: 'RESEND_API_KEY', prefix: 're_', what: 'Resend 的 API key', clears: 'SMTP 密碼' },
  {
    name: 'SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET',
    prefix: '',
    what: 'Google Cloud 的 OAuth 用戶端密鑰',
    clears: 'Google 登入密鑰',
  },
];
const FILE = '.env.cloud.local';

/** 讀 KEY=value 格式的檔案中的一個值；值可以用單、雙引號包起來 */
function readValue(path, name) {
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match?.[1] === name) return match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return undefined;
}

/** 目前 checkout 與主要 checkout（git worktree list 的第一個）的根目錄 */
function candidateRoots() {
  const options = { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] };
  const roots = [execFileSync('git', ['rev-parse', '--show-toplevel'], options).trim()];
  const main = execFileSync('git', ['worktree', 'list', '--porcelain'], options)
    .split(/\r?\n/)
    .find((line) => line.startsWith('worktree '))
    ?.slice('worktree '.length);
  if (main && !roots.includes(main)) roots.push(main);
  return roots;
}

const configText = readFileSync(join(src, 'supabase', 'config.toml'), 'utf8');
const secrets = {};
for (const { name, prefix, what, clears } of KEYS) {
  if (!configText.includes(`env(${name})`)) {
    console.error(`config.toml 沒有用到 ${name}`);
    continue;
  }
  let value = process.env[name] || undefined;
  let source = value ? 'shell' : undefined;
  if (!value) {
    for (const root of candidateRoots()) {
      const path = join(root, FILE);
      if (!existsSync(path)) continue;
      value = readValue(path, name) || undefined;
      if (value) {
        source = path;
        break;
      }
    }
  }
  if (!value) {
    console.error(
      `config.toml 用到 env(${name})，但這個 shell 和 ${FILE} 都沒有這個值，不推送（推送會把${clears}清空）。`,
    );
    console.error(`在 repo 根目錄建立 ${FILE}，寫一行 ${name}=<${what}>。`);
    process.exit(1);
  }
  if (prefix && !value.startsWith(prefix)) {
    console.error(`${source} 裡的 ${name} 不是 ${prefix} 開頭，不像${what}，不推送。`);
    process.exit(1);
  }
  secrets[name] = value;
  console.error(`${name}：已從 ${source} 取得`);
}
if (checkOnly) process.exit(0);

// npx 在 Windows 是 .cmd，要經過 shell；ref 已檢查格式，src 加引號，金鑰只在 env 裡
const command = `npx supabase config push --remote=${ref} --workdir "${src}"${yes ? ' --yes' : ''}`;
const result = spawnSync(command, {
  shell: true,
  stdio: 'inherit',
  env: { ...process.env, ...secrets },
});
process.exit(result.status ?? 1);
