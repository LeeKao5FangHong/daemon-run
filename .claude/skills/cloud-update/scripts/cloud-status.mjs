// 比對雲端專案與部署來源（乾淨的 origin/dev checkout）差在哪裡，只讀不寫。
// 用法：node <本檔> <project ref> <部署來源資料夾>
//   在 repo 根目錄執行（要用這裡的 node_modules 裡的 supabase CLI）；需要 npx supabase 已登入
// 輸出 JSON：
//   migrations.pending       部署來源有、雲端還沒套用的 migration → db push
//   migrations.remoteOnly    雲端有、部署來源沒有的 migration → 停下來回報，不要推
//   functionApi.deployedAt   雲端 api 函式最後部署時間（ISO）
//   functionApi.changesSince 部署之後才合併、會影響 api 函式的提交（supabase/functions、src/types）→ 要重新部署
//   config.changes           config diff 列出的差異（path、local、remote）→ config push
//     removesFromCloud       推送後雲端會失去這個值（多半是還沒合併的 PR 先推上去的）→ 停下來問
//   config.usesResendKey     設定裡用到 env(RESEND_API_KEY) → 用 push-config.mjs 推送，它會從 .env.cloud.local 讀金鑰
//   openBackendPrs           還開著、改到 supabase/functions、migrations、templates、config.toml 或 src/types 的 PR
//                            （gh 不能用時是 null）；它們可能先部署到雲端測試，推送會蓋掉
import { execFileSync, execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const [ref, src] = process.argv.slice(2);
if (!/^[a-z]{20}$/.test(ref ?? '') || !src) {
  console.error('用法：node cloud-status.mjs <project ref> <部署來源資料夾>');
  process.exit(2);
}

const options = {
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
  maxBuffer: 16 * 1024 * 1024,
};
// npx 在 Windows 是 .cmd，要經過 shell；ref 已檢查格式，src 加引號
const supabase = (args) => {
  const output = execSync(`npx supabase ${args} --workdir "${src}"`, options);
  // CLI 會先印出提示訊息，JSON 在最後一個以 { 開頭的行
  return JSON.parse(output.split(/\r?\n/).findLast((line) => line.startsWith('{')));
};
const git = (args) => execFileSync('git', ['-C', src, ...args], options).trim();

const { migrations } = supabase(`migration list --remote=${ref}`);
const pending = migrations.filter((m) => m.local && !m.remote).map((m) => m.local);
const remoteOnly = migrations.filter((m) => m.remote && !m.local).map((m) => m.remote);

const { functions } = supabase(`functions list --remote=${ref}`);
const api = functions.find((f) => f.slug === 'api');
const deployedAt = api ? new Date(api.updated_at) : null;
// --first-parent：以合併進 dev 的時間判斷，而不是原始提交的時間
const functionPaths = ['--', 'supabase/functions', 'src/types'];
const changesSince = git([
  'log',
  '--first-parent',
  '--format=%h %cI %s',
  ...(deployedAt ? [`--since=${deployedAt.toISOString()}`] : []),
  'HEAD',
  ...functionPaths,
])
  .split('\n')
  .filter(Boolean);

const diff = supabase(`config diff --remote=${ref}`);
const configText = readFileSync(join(src, 'supabase', 'config.toml'), 'utf8');
const usesResendKey = configText.includes('env(RESEND_API_KEY)');

// 推送後雲端會失去東西的差異：雲端有值、部署來源沒有，或清單裡有部署來源沒有的項目。
// 多半是還沒合併的 PR 為了測試先推上去的設定
const removes = ({ local, remote }) => {
  if (remote === null || remote === undefined) return false;
  if (local === null || local === undefined) return true;
  if (Array.isArray(remote) && Array.isArray(local)) return remote.some((v) => !local.includes(v));
  return false;
};

// 還開著、改到後端的 PR：它們可能為了測試先部署到雲端，推送部署來源會蓋掉
let openBackendPrs = null;
try {
  const prs = JSON.parse(
    execFileSync(
      'gh',
      [
        'pr',
        'list',
        '--base',
        'dev',
        '--state',
        'open',
        '--limit',
        '100',
        '--json',
        'number,title,files',
      ],
      options,
    ),
  );
  const backend =
    /^supabase\/(functions|migrations|templates)\/|^supabase\/config\.toml$|^src\/types\//;
  openBackendPrs = prs
    .map(({ number, title, files }) => ({
      number,
      title,
      files: files.map((f) => f.path).filter((p) => backend.test(p)),
    }))
    .filter((pr) => pr.files.length > 0)
    .map(({ number, title, files }) => ({
      number,
      title,
      areas: [...new Set(files.map((p) => p.split('/').slice(0, 2).join('/')))],
    }));
} catch {
  // gh 沒安裝或沒登入：輸出 null，由 skill 告訴使用者這一項沒檢查
}

const result = {
  ref,
  source: git(['log', '-1', '--format=%h %cI %s']),
  migrations: { pending, remoteOnly },
  functionApi: {
    deployed: Boolean(api),
    deployedAt: deployedAt?.toISOString() ?? null,
    version: api?.version ?? null,
    changesSince,
  },
  config: {
    changes: (diff.changes ?? []).map((change) => ({
      path: change.path.join('.'),
      local: change.local,
      remote: change.remote,
      removesFromCloud: removes(change),
    })),
    usesResendKey,
  },
  openBackendPrs,
};

process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
