// 在本機 Supabase 實際跑一次操作，比對前後所有資料表，印出真正寫入的資料。
// 用法：node <本檔> <子指令>（在 repo 或 worktree 裡執行；需要 npm install 過、Docker 與 supabase start）
//
//   check                          本機 Supabase 有沒有在跑、migration 和目前分支是否一致
//   writers <資料表>               列出會寫入這張表的資料庫函式、觸發器與後端程式
//   func <函式>                    印出資料庫裡目前生效的函式內容（migration 可能重複定義過很多次）
//   user                           建立測試帳號；已有就沿用。目標、體重等狀態之後用 call 設定
//   call <METHOD> <路徑> [JSON]    以測試帳號呼叫 /api/v1<路徑>，印出回應與前後資料差異
//   snapshot                       先記下目前資料；之後在畫面上操作，再執行 diff
//   diff                           印出和 snapshot 之間的差異
//     JSON 很長或在 PowerShell 不好跳脫時，存成檔案再傳 @檔案路徑
//     call、diff 可加 --tables=a,b：只列這幾張表，而且每一列都印；沒加時每張表最多印 2 列
//   sql <查詢>                     唯讀查詢
//   serve [port]                   提供 API 給 npm run dev 用（預設 54399）
//   cleanup                        刪除測試帳號與它的資料
//
// 只連本機容器：資料庫一律經由 docker exec，API 網址不是本機就停止，不會動到 dev、verify 專案。
// call、serve 在 Node 執行 supabase/functions/api 的 Hono app，和 npm run test:db 相同，與部署後走同一份程式。
// 帳號與快照存在 .explain.local/（*.local 不進版控）。
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const STATE_DIR = join(ROOT, '.explain.local');
const USER_FILE = join(STATE_DIR, 'user.json');
const SNAPSHOT_FILE = join(STATE_DIR, 'snapshot.json');
const PROJECT_ID = readFileSync(join(ROOT, 'supabase/config.toml'), 'utf8').match(
  /^project_id\s*=\s*"([^"]+)"/m,
)[1];
const DB_CONTAINER = `supabase_db_${PROJECT_ID}`;
const MAX_VALUE_LENGTH = 160;
const MAX_ROWS_PER_TABLE = 2;

const print = (line = '') => process.stdout.write(`${line}\n`);
const quoteLiteral = (value) => `'${String(value).replaceAll("'", "''")}'`;

function fail(message) {
  console.error(message);
  process.exit(1);
}

// ---------- 資料庫（只經由本機容器） ----------

function psql(sql, { readOnly = true, tuplesOnly = true } = {}) {
  const args = ['exec', '-i'];
  if (readOnly) args.push('-e', 'PGOPTIONS=-c default_transaction_read_only=on');
  args.push(DB_CONTAINER, 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q');
  if (tuplesOnly) args.push('-At');
  try {
    return execFileSync('docker', args, {
      input: sql,
      encoding: 'utf8',
      maxBuffer: 512 * 1024 * 1024,
      stdio: ['pipe', 'pipe', 'pipe'],
    }).trimEnd();
  } catch (error) {
    return fail(`資料庫指令失敗：${String(error.stderr || error.message).trim()}`);
  }
}

/** 所有應用資料表（含 auth、storage）的每一列，鍵為「表 主鍵值」 */
function takeSnapshot() {
  const tables = psql(`
    select n.nspname || '.' || c.relname || '|' || string_agg(a.attname, ',' order by a.attnum)
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    join pg_index i on i.indrelid = c.oid and i.indisprimary
    join pg_attribute a on a.attrelid = c.oid and a.attnum = any (i.indkey)
    where c.relkind = 'r' and n.nspname in ('public', 'auth', 'storage')
      and c.relname not in ('schema_migrations', 'migrations', 'audit_log_entries')
    group by n.nspname, c.relname
  `);
  const query = tables
    .split('\n')
    .map((line) => {
      const [table, keys] = line.split('|');
      const [schema, name] = table.split('.');
      const key = keys.split(',').map((column) => `x."${column}"::text`);
      return `select jsonb_build_object('t', ${quoteLiteral(table)}, 'k', concat_ws(',', ${key.join(', ')}), 'r', to_jsonb(x)) from "${schema}"."${name}" x`;
    })
    .join('\nunion all\n');
  const rows = {};
  for (const line of psql(query).split('\n').filter(Boolean)) {
    const { t, k, r } = JSON.parse(line);
    rows[`${t} ${k}`] = r;
  }
  return rows;
}

/** Map.groupBy 要 Node 21 以上，專案支援到 20.19 */
function groupBy(items, keyOf) {
  const groups = new Map();
  for (const item of items) {
    const key = keyOf(item);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return groups;
}

function formatValue(table, value) {
  // auth 有密碼雜湊與 token，只列欄位名稱
  if (table.startsWith('auth.')) return '（不顯示）';
  const text = JSON.stringify(value);
  return text.length > MAX_VALUE_LENGTH ? `${text.slice(0, MAX_VALUE_LENGTH)}…` : text;
}

function printDiff(before, after) {
  const changes = [];
  for (const [key, row] of Object.entries(after)) {
    const table = key.slice(0, key.indexOf(' '));
    const old = before[key];
    if (!old) {
      changes.push({
        table,
        kind: '新增',
        fields: Object.entries(row).filter(([, v]) => v !== null),
      });
    } else if (JSON.stringify(old) !== JSON.stringify(row)) {
      const fields = Object.keys(row).filter(
        (name) => JSON.stringify(old[name]) !== JSON.stringify(row[name]),
      );
      changes.push({ table, kind: '修改', old, row, fields });
    }
  }
  for (const key of Object.keys(before)) {
    if (!after[key]) {
      const at = key.indexOf(' ');
      changes.push({ table: key.slice(0, at), kind: '刪除', key: key.slice(at + 1) });
    }
  }

  const byTable = groupBy(changes, (change) => change.table.replace(/^public\./, ''));
  print(`資料差異：${changes.length} 列`);
  for (const table of [...byTable.keys()].toSorted()) {
    const kinds = groupBy(byTable.get(table), (change) => change.kind);
    const counts = [...kinds].map(([kind, rows]) => `${kind} ${rows.length}`).join('、');
    print(`  ${table}：${counts}`);
  }

  const wanted = onlyTables ?? [...byTable.keys()].toSorted();
  for (const table of wanted) {
    const rows = byTable.get(table) ?? [];
    if (onlyTables && rows.length === 0) print(`\n${table}：沒有變動`);
    const shown = onlyTables ? rows : rows.slice(0, MAX_ROWS_PER_TABLE);
    for (const change of shown) printChange(table, change);
    if (rows.length > shown.length) {
      print(`\n（${table} 還有 ${rows.length - shown.length} 列，用 --tables=${table} 全部列出）`);
    }
  }
}

function printChange(table, change) {
  print(`\n[${change.kind}] ${table}${change.key ? ` ${change.key}` : ''}`);
  if (change.kind === '新增') {
    for (const [name, value] of change.fields) {
      print(`  ${name} = ${formatValue(change.table, value)}`);
    }
  }
  if (change.kind === '修改') {
    for (const name of change.fields) {
      const from = formatValue(change.table, change.old[name]);
      print(`  ${name}: ${from} → ${formatValue(change.table, change.row[name])}`);
    }
  }
}

// ---------- 本機 API ----------

let cachedEnv;
function localEnv() {
  if (cachedEnv) return cachedEnv;
  const output = execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    shell: process.platform === 'win32',
  });
  const status = JSON.parse(output.slice(output.indexOf('{'), output.lastIndexOf('}') + 1));
  if (!['127.0.0.1', 'localhost'].includes(new URL(status.API_URL).hostname)) {
    fail(`API 網址不是本機（${status.API_URL}），停止執行`);
  }
  cachedEnv = {
    SUPABASE_URL: status.API_URL,
    SUPABASE_ANON_KEY: status.ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: status.SERVICE_ROLE_KEY,
    ENABLE_TEST_ENDPOINTS: 'true',
  };
  return cachedEnv;
}

/** 用專案的 Vite 載入 TypeScript 與信件範本（TSX） */
async function loadApp() {
  const vitePath = createRequire(join(ROOT, 'package.json')).resolve('vite');
  const { createServer: createViteServer } = await import(pathToFileURL(vitePath).href);
  const vite = await createViteServer({
    root: ROOT,
    configFile: false,
    envFile: false,
    appType: 'custom',
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true },
  });
  const { createApp } = await vite.ssrLoadModule('/supabase/functions/api/app.ts');
  const { createDeps } = await vite.ssrLoadModule('/supabase/functions/api/deps.ts');
  const env = localEnv();
  return { app: createApp(createDeps({ get: (name) => env[name] })), close: () => vite.close() };
}

async function adminFetch(path, method, body) {
  const env = localEnv();
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  const response = await fetch(`${env.SUPABASE_URL}${path}`, {
    method,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) fail(`${method} ${path} 失敗：${response.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

const readUser = () =>
  existsSync(USER_FILE)
    ? JSON.parse(readFileSync(USER_FILE, 'utf8'))
    : fail('還沒有測試帳號，先執行 user');

async function accessToken() {
  const { email, password } = readUser();
  const session = await adminFetch('/auth/v1/token?grant_type=password', 'POST', {
    email,
    password,
  });
  return session.access_token;
}

// ---------- 子指令 ----------

const commands = {
  check() {
    const applied = psql('select version from supabase_migrations.schema_migrations').split('\n');
    const files = readdirSync(join(ROOT, 'supabase/migrations'))
      .filter((name) => name.endsWith('.sql'))
      .map((name) => name.split('_')[0]);
    const pending = files.filter((version) => !applied.includes(version));
    const foreign = applied.filter((version) => !files.includes(version));
    const commit = execFileSync('git', ['log', '-1', '--format=%h %cs %s'], {
      cwd: ROOT,
      encoding: 'utf8',
    }).trim();
    print(`容器：${DB_CONTAINER} 執行中`);
    print(`程式版本：${commit}`);
    print(`已套用 migration：${applied.length} 支`);
    if (pending.length) print(`資料庫還沒套用（這個分支有）：${pending.join(', ')}`);
    if (foreign.length) print(`資料庫多出來的（這個分支沒有）：${foreign.join(', ')}`);
    if (!pending.length && !foreign.length) print('資料表結構和目前分支一致');
  },

  writers(table) {
    if (!/^[a-z_]+$/.test(table ?? '')) fail('用法：writers <資料表>');
    const verb = `(insert\\s+into|update|delete\\s+from)\\s+(only\\s+)?(public\\.)?${table}\\M`;
    print('資料庫函式（目前生效的版本）：');
    print(
      psql(`select '  ' || n.nspname || '.' || p.proname
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname in ('public', 'internal') and p.prosrc ~* ${quoteLiteral(verb)}
        order by 1`) || '  無',
    );
    print('這張表上的觸發器：');
    print(
      psql(`select '  ' || t.tgname || ' → ' || t.tgfoid::regproc
        from pg_trigger t where t.tgrelid = ${quoteLiteral(`public.${table}`)}::regclass and not t.tgisinternal
        order by 1`) || '  無',
    );
    print('後端程式直接寫入：');
    const found = [];
    for (const file of listSources(join(ROOT, 'supabase/functions'))) {
      const source = readFileSync(file, 'utf8');
      const pattern = new RegExp(
        `from\\(\\s*'${table}'\\s*\\)\\s*\\.(insert|update|upsert|delete)\\b`,
        'g',
      );
      for (const match of source.matchAll(pattern)) {
        const line = source.slice(0, match.index).split('\n').length;
        const path = file.slice(ROOT.length + 1).replaceAll('\\', '/');
        found.push(`  ${path}:${line} ${match[1]}`);
      }
    }
    print(found.join('\n') || '  無');
    print('（表名用變數傳入的寫法抓不到，另外用搜尋確認）');
  },

  func(name) {
    if (!/^[a-z_.]+$/.test(name ?? '')) fail('用法：func <函式>');
    const bare = name.split('.').pop();
    const definition = psql(`select pg_get_functiondef(p.oid) || ';' from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'internal') and p.proname = ${quoteLiteral(bare)}`);
    print(definition || `找不到函式 ${name}`);
  },

  async user() {
    if (existsSync(USER_FILE)) {
      print(`沿用測試帳號 ${readUser().id}`);
      return;
    }
    const email = `explain-${randomUUID().slice(0, 8)}@example.com`;
    const password = randomUUID();
    const user = await adminFetch('/auth/v1/admin/users', 'POST', {
      email,
      password,
      email_confirm: true,
    });
    mkdirSync(STATE_DIR, { recursive: true });
    writeFileSync(USER_FILE, JSON.stringify({ id: user.id, email, password }));
    await adminFetch('/rest/v1/profiles', 'POST', {
      id: user.id,
      nickname: '流程測試',
      gender: 'undisclosed',
      height_cm: 170,
      weight_kg: 65,
      timezone: 'Asia/Taipei',
    });
    print(`建立測試帳號 ${user.id}（帳密在 .explain.local/user.json）`);
  },

  async call(method, path, body) {
    if (!method || !path?.startsWith('/')) fail('用法：call <METHOD> <路徑> [JSON]');
    const payload = body?.startsWith('@') ? readFileSync(body.slice(1), 'utf8') : body;
    const token = await accessToken();
    const { app, close } = await loadApp();
    const before = takeSnapshot();
    const response = await app.request(`/api/v1${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Requested-With': 'daemon-run',
        ...(payload ? { 'Content-Type': 'application/json' } : {}),
      },
      body: payload,
    });
    const text = await response.text();
    const after = takeSnapshot();
    print(`${method} /api/v1${path} → ${response.status}`);
    print(text);
    print();
    printDiff(before, after);
    await close();
  },

  snapshot() {
    mkdirSync(STATE_DIR, { recursive: true });
    const rows = takeSnapshot();
    writeFileSync(SNAPSHOT_FILE, JSON.stringify(rows));
    print(`已記下 ${Object.keys(rows).length} 列；操作完再執行 diff`);
  },

  diff() {
    if (!existsSync(SNAPSHOT_FILE)) fail('還沒有快照，先執行 snapshot');
    printDiff(JSON.parse(readFileSync(SNAPSHOT_FILE, 'utf8')), takeSnapshot());
  },

  sql(query) {
    if (!query) fail('用法：sql <查詢>');
    print(psql(query, { tuplesOnly: false }));
  },

  async serve(port = '54399') {
    const { app } = await loadApp();
    createServer(async (request, response) => {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const hasBody = !['GET', 'HEAD'].includes(request.method) && chunks.length > 0;
      // Vite 的轉發會把 /api/ 改成 /functions/v1/api/（vite.config.ts）
      const result = await app.request(request.url.replace(/^\/functions\/v1/, ''), {
        method: request.method,
        headers: request.headers,
        body: hasBody ? Buffer.concat(chunks) : undefined,
      });
      const headers = Object.fromEntries(result.headers);
      const cookies = result.headers.getSetCookie();
      if (cookies.length) headers['set-cookie'] = cookies;
      response.writeHead(result.status, headers);
      response.end(Buffer.from(await result.arrayBuffer()));
    }).listen(Number(port), '127.0.0.1', () => {
      print(`API 在 http://127.0.0.1:${port}；前端用 API_PROXY_TARGET 指到這裡再執行 npm run dev`);
    });
  },

  async cleanup() {
    if (existsSync(USER_FILE)) {
      const { id } = readUser();
      await adminFetch(`/auth/v1/admin/users/${id}`, 'DELETE');
      print(`已刪除測試帳號 ${id}`);
    }
    rmSync(STATE_DIR, { recursive: true, force: true });
  },
};

function listSources(directory) {
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter(
      (entry) => entry.isFile() && entry.name.endsWith('.ts') && !entry.name.includes('.test.'),
    )
    .map((entry) => join(entry.parentPath, entry.name));
}

const TABLES_FLAG = '--tables=';
const argv = process.argv.slice(2);
const onlyTables = argv
  .find((arg) => arg.startsWith(TABLES_FLAG))
  ?.slice(TABLES_FLAG.length)
  .split(',');
const [name, ...args] = argv.filter((arg) => !arg.startsWith(TABLES_FLAG));
if (!Object.hasOwn(commands, name ?? '')) fail(`子指令：${Object.keys(commands).join('、')}`);
await commands[name](...args);
