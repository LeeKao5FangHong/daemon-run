// 條款檔的檢查（01-member/consent.md「版本」、NFR-CONS-02），PR 檢查與本機都用這支：
//   node scripts/check-legal.mjs [base]     base 預設 origin/dev
// 1. base 已有的條款檔不可修改、改名或刪除，要改就新增一版（同 migration 的規則）
// 2. 檔名、檔頭與 src/types/legal.ts 的版本清單一致，日期由舊到新、不重複，第一版需要同意
// 3. 正文只用支援的語法，而且沒有「待填」
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { parseLegalFile } from '../src/lib/legalMarkdown.ts';
import { LEGAL_VERSIONS } from '../src/types/legal.ts';

const LEGAL_DIR = 'src/legal';
const FILE_NAME = /^(\d{4})(\d{2})(\d{2})_[a-z0-9]+(?:_[a-z0-9]+)*\.md$/;

const versionOf = (name) => {
  const match = name.match(FILE_NAME);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
};

/** base 已有、但在這個分支被改掉的檔案，以及比 base 最新一版還早的新檔案 */
function checkHistory(root, base) {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  const errors = [];
  const published = git('ls-tree', '-r', '--name-only', base, '--', LEGAL_DIR)
    .split('\n')
    .filter((path) => path.endsWith('.md'));

  // 和工作目錄比較，還沒 commit 的修改在本機也查得到；--no-renames 讓改名顯示成刪除加新增
  const changed = git(
    'diff',
    '--no-renames',
    '--name-status',
    git('merge-base', base, 'HEAD'),
    '--',
    LEGAL_DIR,
  )
    .split('\n')
    .filter(Boolean)
    .map((line) => line.split('\t'));
  for (const [status, path] of changed) {
    if (!published.includes(path) || status === 'A') continue;
    const action = status === 'D' ? '刪除或改名' : '修改';
    errors.push(`${path}：已發布的版本不可${action}。請還原這個檔案，把新內容放在新日期的檔案`);
  }

  for (const document of Object.keys(LEGAL_VERSIONS)) {
    const prefix = `${LEGAL_DIR}/${document}/`;
    const names = published.filter((path) => path.startsWith(prefix));
    const latest = names
      .map((path) => versionOf(path.slice(prefix.length)) ?? '')
      .toSorted()
      .at(-1);
    if (!latest || !existsSync(join(root, prefix))) continue;
    for (const name of readdirSync(join(root, prefix))) {
      const version = versionOf(name);
      if (version && !names.includes(prefix + name) && version <= latest) {
        errors.push(`${prefix}${name}：新版本的日期要比已發布的最新一版（${latest}）晚`);
      }
    }
  }
  return errors;
}

/** 檔案內容與版本清單 */
function checkFiles(root, versions) {
  const errors = [];
  for (const [document, list] of Object.entries(versions)) {
    const dir = `${LEGAL_DIR}/${document}`;
    const names = existsSync(join(root, dir)) ? readdirSync(join(root, dir)).toSorted() : [];
    const found = [];
    for (const name of names) {
      const path = `${dir}/${name}`;
      const version = versionOf(name);
      if (!version) {
        errors.push(`${path}：檔名要是 <YYYYMMDD>_<小寫英文描述>.md`);
        continue;
      }
      const raw = readFileSync(join(root, path), 'utf8');
      if (raw.includes('待填')) errors.push(`${path}：還有「待填」的內容`);
      try {
        const file = parseLegalFile(raw);
        if (file.version !== version) errors.push(`${path}：檔頭的 version 和檔名的日期不同`);
        found.push({ version, requiresConsent: file.requiresConsent });
      } catch (error) {
        errors.push(`${path}：${error.message}`);
      }
    }
    if (found.some((item, index) => index > 0 && item.version === found[index - 1].version)) {
      errors.push(`${dir}：同一天只能有一版`);
    }
    if (found.length === 0) errors.push(`${dir}：至少要有一版`);
    else if (!found[0].requiresConsent) errors.push(`${dir}：第一版的 requiresConsent 要是 true`);
    if (JSON.stringify(found) !== JSON.stringify(list)) {
      errors.push(`${dir}：檔案和 src/types/legal.ts 的 LEGAL_VERSIONS.${document} 不一致`);
    }
  }
  return errors;
}

export function checkLegal({ root = process.cwd(), base, versions = LEGAL_VERSIONS }) {
  return [...checkHistory(root, base), ...checkFiles(root, versions)];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const errors = checkLegal({ base: process.argv[2] ?? 'origin/dev' });
  for (const error of errors) console.error(`✗ ${error}`);
  if (errors.length > 0) {
    console.error('\n條款改版的步驟見 supabase/README.md「條款改版」。');
    process.exit(1);
  }
  console.log('✓ 條款檔檢查通過');
}
