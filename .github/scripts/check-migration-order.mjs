// 合併進 dev 前檢查 migration 的順序：issue #274。
// 用法：node <本檔> [<基準分支>]（預設 origin/dev），在 repo 裡執行，要有完整的 git 歷史
//   ALLOW_EDIT=true 時，修改既有 migration 只警告、不擋（PR 標籤 migration-exception）
//
// db push 只會套用比雲端最後一支更晚的 migration，太早的會讓整個 Deploy dev 停下來。所以：
//   - 這個分支新增的 migration，版本號要比基準分支「目前」最後一支晚，也不能互相重複
//   - 基準分支已有的 migration 不能修改、改名或刪除：雲端套用過就不會再執行，改了也沒有作用
// 結果寫到 GITHUB_OUTPUT 的 changed=true|false（有沒有改到 migration）；不通過時結束碼 1。
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

const DIR = 'supabase/migrations/';
const base = process.argv[2] ?? 'origin/dev';
const allowEdit = process.env.ALLOW_EDIT === 'true';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
const log = (text) => process.stdout.write(`${text}\n`);
const name = (path) => path.slice(path.lastIndexOf('/') + 1);
const versionOf = (path) => name(path).match(/^(\d{14})_.+\.sql$/)?.[1];

const paths = (output) => output.split('\0').filter((path) => path.endsWith('.sql'));
// 三個點：只看這個分支自己的改動，不把基準分支之後新增的檔案當成被刪除
const diff = (filter) =>
  paths(
    git(
      'diff',
      '-z',
      '--name-only',
      '--no-renames',
      `--diff-filter=${filter}`,
      `${base}...HEAD`,
      '--',
      `:/${DIR}`,
    ),
  );

const existing = paths(git('ls-tree', '-z', '--name-only', '--full-tree', base, DIR));
const existingByVersion = new Map(existing.map((path) => [versionOf(path), path]));
const latest = existing.map(versionOf).filter(Boolean).toSorted().at(-1) ?? '';

const added = diff('A');
const edited = diff('a');
const errors = [];
const report = (path, message) => errors.push({ path, message });

const seen = new Map();
for (const path of added) {
  const version = versionOf(path);
  if (!version) {
    report(path, '檔名要是 <14 位數時間戳>_<英文描述>.sql，否則 db push 不會套用');
  } else if (existingByVersion.has(version)) {
    report(
      path,
      `版本號和 ${base} 的 ${name(existingByVersion.get(version))} 重複，請改成新的時間戳`,
    );
  } else if (version < latest) {
    report(path, `時間戳比 ${base} 最後一支 ${latest} 早，Deploy dev 會失敗，請改成更晚的時間戳`);
  } else if (seen.has(version)) {
    report(path, `版本號和同一個分支的 ${name(seen.get(version))} 重複，請改成不同的時間戳`);
  }
  if (version) seen.set(version, path);
}

for (const path of edited) {
  const message = `${base} 已有這支 migration，不能修改、改名或刪除，請還原並新增一支 migration`;
  if (allowEdit) log(`::warning file=${path}::已用標籤放行：${message}`);
  else report(path, `${message}。確定還沒套用到 dev 專案時，加上 PR 標籤 migration-exception`);
}

for (const { path, message } of errors) log(`::error file=${path}::${name(path)}：${message}`);
if (errors.length === 0) {
  log(`migration 順序正確：新增 ${added.length} 支，${base} 最後一支是 ${latest || '（沒有）'}`);
}

if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `changed=${added.length + edited.length > 0}\n`);
}
process.exit(errors.length > 0 ? 1 : 0);
