// 推送 supabase/config.toml 到雲端專案；設定用到 env(RESEND_API_KEY) 時，先從 .env.cloud.local 讀金鑰。
// 用法：node <本檔> <project ref> <部署來源資料夾> [--yes] [--check]
//   在 repo 根目錄執行（要用這裡的 node_modules 裡的 supabase CLI）
//   --check：只檢查金鑰找不找得到、格式對不對，不推送
// 金鑰來源依序：這個 shell 的 RESEND_API_KEY → 目前 checkout 的 .env.cloud.local → 主要 checkout 的 .env.cloud.local
// 金鑰只放進子程序的環境變數，不出現在指令列，也不會印出來。找不到金鑰時不推送：推送會把 SMTP 密碼清空。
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

const KEY = 'RESEND_API_KEY';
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

const usesKey = readFileSync(join(src, 'supabase', 'config.toml'), 'utf8').includes(`env(${KEY})`);
let key = process.env[KEY] || undefined;
let source = key ? 'shell' : undefined;
if (usesKey && !key) {
  for (const root of candidateRoots()) {
    const path = join(root, FILE);
    if (!existsSync(path)) continue;
    key = readValue(path, KEY) || undefined;
    if (key) {
      source = path;
      break;
    }
  }
}

if (usesKey && !key) {
  console.error(
    `config.toml 用到 env(${KEY})，但這個 shell 和 ${FILE} 都沒有這個值，不推送（推送會把 SMTP 密碼清空）。`,
  );
  console.error(`在 repo 根目錄建立 ${FILE}，寫一行 ${KEY}=<從 Resend 複製的金鑰>。`);
  process.exit(1);
}
if (usesKey && !key.startsWith('re_')) {
  console.error(`${source} 裡的 ${KEY} 不是 re_ 開頭，不像 Resend 的 API key，不推送。`);
  process.exit(1);
}

console.error(usesKey ? `${KEY}：已從 ${source} 取得` : `config.toml 沒有用到 ${KEY}`);
if (checkOnly) process.exit(0);

// npx 在 Windows 是 .cmd，要經過 shell；ref 已檢查格式，src 加引號，金鑰只在 env 裡
const command = `npx supabase config push --remote=${ref} --workdir "${src}"${yes ? ' --yes' : ''}`;
const result = spawnSync(command, {
  shell: true,
  stdio: 'inherit',
  env: key ? { ...process.env, [KEY]: key } : process.env,
});
process.exit(result.status ?? 1);
