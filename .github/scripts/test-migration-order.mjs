// check-migration-order.mjs 的測試：node --test .github/scripts/test-migration-order.mjs
// 每個案例在暫存資料夾建立一個小的 git repo。檔名不用 .test.mjs，避免被 vitest 收進去。
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

const script = path.join(import.meta.dirname, 'check-migration-order.mjs');
const FIRST = '20260101000000_first.sql';
const LAST = '20260103000000_last.sql';

/** dev 有 FIRST、LAST；change 在分支上改檔案；devLater 模擬分支開出去之後 dev 又合併了別的 */
function check(t, change, { devLater, env = {} } = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'migration-order-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dir = path.join(root, 'supabase/migrations');
  mkdirSync(dir, { recursive: true });
  const git = (...args) =>
    execFileSync(
      'git',
      ['-c', 'user.name=test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false']
        .concat(['-c', `core.hooksPath=${path.join(root, 'no-hooks')}`])
        .concat(args),
      { cwd: root, stdio: 'pipe' },
    );
  const commit = () => {
    git('add', '-A');
    git('commit', '--allow-empty', '-m', 'x');
  };
  const files = {
    write: (file, sql = 'select 1;\n') => writeFileSync(path.join(dir, file), sql),
    remove: (file) => rmSync(path.join(dir, file)),
    rename: (from, to) => renameSync(path.join(dir, from), path.join(dir, to)),
  };

  git('init', '-q', '-b', 'dev');
  files.write(FIRST);
  files.write(LAST);
  commit();
  git('switch', '-q', '-c', 'feature');
  change(files);
  commit();
  if (devLater) {
    git('switch', '-q', 'dev');
    devLater(files);
    commit();
    git('switch', '-q', 'feature');
  }

  const output = path.join(root, 'output');
  writeFileSync(output, '');
  const result = spawnSync(process.execPath, [script, 'dev'], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ALLOW_EDIT: '', ...env, GITHUB_OUTPUT: output },
  });
  assert.equal(result.stderr, '');
  return { code: result.status, log: result.stdout, output: readFileSync(output, 'utf8') };
}

test('沒有改到 migration：通過，changed=false', (t) => {
  const result = check(t, () => {});
  assert.equal(result.code, 0);
  assert.equal(result.output, 'changed=false\n');
});

test('比 dev 最後一支晚：通過，changed=true', (t) => {
  const result = check(t, (files) => files.write('20260104000000_new.sql'));
  assert.equal(result.code, 0);
  assert.equal(result.output, 'changed=true\n');
});

test('比 dev 最後一支早：擋下', (t) => {
  const result = check(t, (files) => files.write('20260102000000_new.sql'));
  assert.equal(result.code, 1);
  assert.match(result.log, /20260102000000_new\.sql：時間戳比 dev 最後一支 20260103000000 早/);
  assert.equal(result.output, 'changed=true\n');
});

test('分支開出去之後 dev 先合併更晚的：擋下，而且不把 dev 的新檔案當成被刪除', (t) => {
  const result = check(t, (files) => files.write('20260104000000_new.sql'), {
    devLater: (files) => files.write('20260105000000_other.sql'),
  });
  assert.equal(result.code, 1);
  assert.match(result.log, /早/);
  assert.doesNotMatch(result.log, /other\.sql：/);
});

test('版本號和 dev 的重複：擋下', (t) => {
  const result = check(t, (files) => files.write('20260103000000_new.sql'));
  assert.equal(result.code, 1);
  assert.match(result.log, /和 dev 的 20260103000000_last\.sql 重複/);
});

test('同一個分支的版本號重複：擋下', (t) => {
  const result = check(t, (files) => {
    files.write('20260104000000_a.sql');
    files.write('20260104000000_b.sql');
  });
  assert.equal(result.code, 1);
  assert.match(result.log, /和同一個分支的 20260104000000_a\.sql 重複/);
});

test('檔名格式不對：擋下', (t) => {
  const result = check(t, (files) => files.write('new.sql'));
  assert.equal(result.code, 1);
  assert.match(result.log, /檔名要是/);
});

for (const [action, change] of [
  ['修改', (files) => files.write(LAST, 'select 2;\n')],
  ['刪除', (files) => files.remove(LAST)],
  ['改名', (files) => files.rename(LAST, '20260104000000_last.sql')],
]) {
  test(`${action} dev 已有的 migration：擋下，有標籤時放行`, (t) => {
    const blocked = check(t, change);
    assert.equal(blocked.code, 1);
    assert.match(blocked.log, /::error file=.*20260103000000_last\.sql：.*不能修改/);

    const allowed = check(t, change, { env: { ALLOW_EDIT: 'true' } });
    assert.equal(allowed.code, 0);
    assert.match(allowed.log, /::warning/);
  });
}

test('標籤只放行修改，不放行順序錯誤', (t) => {
  const result = check(t, (files) => files.write('20260102000000_new.sql'), {
    env: { ALLOW_EDIT: 'true' },
  });
  assert.equal(result.code, 1);
});
