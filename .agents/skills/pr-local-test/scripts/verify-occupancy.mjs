// 檢查驗證用專案（verify）上有哪些 migration 不在目前分支，並找出它們來自哪個 PR。
// 用法：node <本檔>（在 repo 根目錄執行；需要 npx supabase 已登入、gh 已登入、已 git fetch origin）
// 輸出 JSON：
//   pending：目前分支有、verify 還沒有的 migration
//   foreign：verify 有、目前分支沒有的 migration，各自標上 status
//     merged   已在 origin/dev → 沒人需要，可以直接重設 verify
//     closed   來自已關閉但沒合併的 PR → 沒人在用
//     open     來自還開著的 PR → 有人可能正在用 verify，不要重設
//     unknown  找不到來源（PR 後來改了版本號、或從沒開 PR）→ 當成有人在用
//   changed：verify 已套用、但內容和目前分支的檔案不同的 migration（作者推上 verify 後又改了同一支）
//            db push 會略過它們，要重設 verify 或走本機
//   behindDev：origin/dev 已有、目前分支還沒有的 migration 檔名
import { execFileSync, execSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';

const VERIFY_REF = 'qsccqyhvgoxvnzhtsonk';
const options = { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] };
// git、gh 是執行檔，直接呼叫，參數不經過 shell（migration 路徑的 * 要交給 git 比對）
const run = (cmd, args) => execFileSync(cmd, args, options);

// npx 在 Windows 是 .cmd，要經過 shell；這行沒有外部輸入
// CLI 會先印出提示訊息，JSON 在最後一個以 { 開頭的行
const listOutput = execSync(`npx supabase migration list --remote=${VERIFY_REF}`, options);
const jsonLine = listOutput.split(/\r?\n/).findLast((line) => line.startsWith('{'));
const { migrations } = JSON.parse(jsonLine);

const pending = migrations.filter((m) => m.local && !m.remote).map((m) => m.local);
const foreignVersions = migrations.filter((m) => m.remote && !m.local).map((m) => m.remote);

// verify 存的是拆成一句一句、去掉分號的 SQL；比對時去掉所有空白與分號
const normalize = (sql) => sql.replace(/[\s;]+/g, '');
const appliedVersions = migrations.filter((m) => m.local && m.remote).map((m) => m.local);
let changed = [];
if (appliedVersions.length > 0) {
  // --read-only 不需要確認；結果在 rows 裡
  const queryOutput = execSync(
    `npx supabase db query --remote=${VERIFY_REF} --read-only --output-format json "select version, statements from supabase_migrations.schema_migrations where version in (${appliedVersions.map((v) => `'${v}'`).join(',')})"`,
    options,
  );
  const { rows } = JSON.parse(
    queryOutput.slice(queryOutput.indexOf('{'), queryOutput.lastIndexOf('}') + 1),
  );
  const files = readdirSync('supabase/migrations');
  changed = rows
    .filter((row) => {
      const file = files.find((name) => name.startsWith(`${row.version}_`));
      return (
        file &&
        normalize(readFileSync(`supabase/migrations/${file}`, 'utf8')) !==
          normalize(row.statements.join(''))
      );
    })
    .map((row) => row.version);
}

let prs = [];
if (foreignVersions.length > 0) {
  prs = JSON.parse(
    run('gh', [
      'pr',
      'list',
      '--state',
      'all',
      '--limit',
      '100',
      '--json',
      'number,title,state,headRefName,author,files',
    ]),
  );
}

const foreign = foreignVersions.map((version) => {
  const pathspec = `supabase/migrations/${version}_*`;
  if (run('git', ['log', 'origin/dev', '-1', '--format=%h', '--', pathspec]).trim()) {
    return { version, status: 'merged' };
  }
  const pr = prs.find((p) =>
    p.files?.some((f) => f.path.startsWith(`supabase/migrations/${version}_`)),
  );
  if (pr) {
    return {
      version,
      status: pr.state === 'MERGED' ? 'merged' : pr.state === 'CLOSED' ? 'closed' : 'open',
      pr: pr.number,
      title: pr.title,
      branch: pr.headRefName,
      author: pr.author?.login,
    };
  }
  // PR 目前的檔案找不到時，從所有已抓下來的分支歷史找
  const commit = run('git', ['log', '--all', '-1', '--format=%H', '--', pathspec]).trim();
  const branches = commit
    ? run('git', ['branch', '-r', '--contains', commit])
        .split(/\r?\n/)
        .map((b) => b.trim())
        .filter(Boolean)
    : [];
  return { version, status: 'unknown', branches };
});

// origin/dev 有、目前分支沒有的 migration：PR 落後 dev，測到的資料表可能和合併後不同
const behindDev = run('git', [
  'diff',
  '--name-only',
  '--diff-filter=A',
  'HEAD...origin/dev',
  '--',
  'supabase/migrations',
])
  .split(/\r?\n/)
  .filter(Boolean)
  .map((path) => path.replace(/^supabase\/migrations\//, ''));

process.stdout.write(`${JSON.stringify({ pending, changed, foreign, behindDev }, null, 2)}\n`);
