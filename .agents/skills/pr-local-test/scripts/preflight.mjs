// 開始測 PR 前檢查工具與環境，印出 JSON 並以結束碼表示能否繼續。
// 用法：node <本檔>（在 repo 根目錄或 worktree 根目錄執行）
// 每一項的 need 表示哪條路線需要它：
//   all      所有路線都需要；缺少時結束碼為 1，要停下來回報
//   dev      dev 路線（只有前端改動）
//   verify   verify 路線
//   localdb  本機 Supabase 路線（選用，沒有就不能走這條）
// status：ok／missing／copyable（這裡沒有，但主要 checkout 有，可以複製過來）／pending（npm install 之後再檢查）
import { execFileSync, execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const VERIFY_REF = 'qsccqyhvgoxvnzhtsonk';
const DEV_REF = 'xxvzvihyaqmjwamtwdwa';
const quiet = { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] };
const results = [];

function check(name, need, fn) {
  try {
    const { status = 'ok', detail = '', fix = '' } = fn() ?? {};
    results.push({ name, need, status, detail, fix });
  } catch (error) {
    const message = String(error.stderr || error.message || error)
      .trim()
      .split(/\r?\n/)[0];
    results.push({ name, need, status: 'missing', detail: message, fix: '' });
  }
}

// --- 所有路線 ---

check('node', 'all', () => {
  // 與 Vite 的 engines 相同：^20.19.0 || >=22.12.0
  const [major, minor] = process.versions.node.split('.').map(Number);
  const ok = (major === 20 && minor >= 19) || (major === 22 && minor >= 12) || major > 22;
  return ok
    ? { detail: process.version }
    : { status: 'missing', detail: process.version, fix: '安裝 Node 20.19 以上或 22.12 以上' };
});

check('git', 'all', () => {
  const version = execFileSync('git', ['--version'], quiet).trim();
  const origin = execFileSync('git', ['remote', 'get-url', 'origin'], quiet).trim();
  return { detail: `${version}；origin ${origin}` };
});

check('gh', 'all', () => {
  try {
    execFileSync('gh', ['auth', 'status'], quiet);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return {
        status: 'missing',
        detail: '沒有安裝 GitHub CLI',
        fix: '安裝 https://cli.github.com/',
      };
    }
    return { status: 'missing', detail: '尚未登入', fix: '執行 gh auth login' };
  }
  return {};
});

const hasNodeModules = existsSync('node_modules');
check('node_modules', 'all', () =>
  hasNodeModules
    ? {}
    : {
        status: 'pending',
        detail: '還沒安裝套件',
        fix: '拉下 PR 後執行 npm install，再跑一次本檢查',
      },
);

// --- 環境檔 ---

// worktree 的環境檔通常要從主要 checkout 複製
let mainCheckout = null;
try {
  const first = execFileSync('git', ['worktree', 'list', '--porcelain'], quiet).split(/\r?\n/)[0];
  const path = first.replace(/^worktree /, '');
  if (path && join(path) !== join(process.cwd())) mainCheckout = path;
} catch {
  // 不是 git repo 時 git 那一項已經會報錯
}

function readKeys(path) {
  return new Set(
    readFileSync(path, 'utf8')
      .split(/\r?\n/)
      .map((line) => line.match(/^([A-Z_][A-Z0-9_]*)=\S/)?.[1])
      .filter(Boolean),
  );
}

function checkEnvFile(file, need, requiredKeys, howToFill) {
  check(file, need, () => {
    if (!existsSync(file)) {
      if (mainCheckout && existsSync(join(mainCheckout, file))) {
        return {
          status: 'copyable',
          detail: `主要 checkout 有：${mainCheckout}`,
          fix: `複製 ${file}`,
        };
      }
      return { status: 'missing', detail: '檔案不存在', fix: howToFill };
    }
    const keys = readKeys(file);
    const missingKeys = requiredKeys.filter((key) => !keys.has(key));
    return missingKeys.length === 0
      ? {}
      : { status: 'missing', detail: `缺少 ${missingKeys.join('、')}`, fix: howToFill };
  });
}

// dev 路線：proxy 目標可以在 .env.local 或 .env.development.local
check('API_PROXY_TARGET（dev）', 'dev', () => {
  const candidates = ['.env.development.local', '.env.local'];
  const found = candidates.find(
    (file) => existsSync(file) && readKeys(file).has('API_PROXY_TARGET'),
  );
  if (found) return { detail: found };
  const copyable = mainCheckout && candidates.find((file) => existsSync(join(mainCheckout, file)));
  if (copyable)
    return { status: 'copyable', detail: `主要 checkout 有 ${copyable}`, fix: `複製 ${copyable}` };
  return {
    status: 'missing',
    detail: '沒有 .env.local 或 .env.development.local',
    fix: '依 supabase/README.md「第一次設定」第 4 步建立 .env.local',
  };
});
checkEnvFile(
  '.env.test.local',
  'dev',
  ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'],
  '依 supabase/README.md「第一次設定」第 5 步建立（建立 dev 測試帳號用）',
);
checkEnvFile(
  '.env.verify.local',
  'verify',
  ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'],
  '依 supabase/README.md「第一次設定」第 5 步建立，填驗證用專案的值',
);

// --- Supabase CLI ---

check('supabase CLI', 'verify', () => {
  if (!hasNodeModules) return { status: 'pending', fix: 'npm install 之後再檢查' };
  return {
    detail: execSync('npx --no-install supabase --version', quiet).trim().split(/\r?\n/)[0],
  };
});

check('supabase 登入與專案權限', 'verify', () => {
  if (!hasNodeModules) return { status: 'pending', fix: 'npm install 之後再檢查' };
  let output;
  try {
    output = execSync('npx --no-install supabase projects list -o json', quiet);
  } catch {
    return { status: 'missing', detail: '尚未登入或無法連線', fix: '執行 npx supabase login' };
  }
  const refs = new Set(JSON.parse(output.slice(output.indexOf('['))).map((project) => project.id));
  const missing = [VERIFY_REF, DEV_REF].filter((ref) => !refs.has(ref));
  return missing.length === 0
    ? { detail: '可存取 dev 與 verify 專案' }
    : {
        status: missing.includes(VERIFY_REF) ? 'missing' : 'ok',
        detail: `帳號看不到專案：${missing.join('、')}`,
        fix: '請專案管理者把你加進 Supabase organization',
      };
});

// --- 本機 Supabase（選用） ---

check('docker', 'localdb', () => {
  try {
    const version = execFileSync(
      'docker',
      ['info', '--format', '{{.ServerVersion}}'],
      quiet,
    ).trim();
    return { detail: `Docker ${version}` };
  } catch (error) {
    return error.code === 'ENOENT'
      ? { status: 'missing', detail: '沒有安裝 Docker', fix: '要走本機路線時安裝 Docker Desktop' }
      : { status: 'missing', detail: 'Docker 沒有在執行', fix: '啟動 Docker Desktop' };
  }
});

const blocking = results.filter((r) => r.need === 'all' && r.status === 'missing');
process.stdout.write(`${JSON.stringify({ ok: blocking.length === 0, results }, null, 2)}\n`);
process.exit(blocking.length === 0 ? 0 : 1);
