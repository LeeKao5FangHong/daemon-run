#!/usr/bin/env node
// 在 git linked worktree 裡執行 Spectra CLI，讓它讀寫 worktree 自己的 docs/spectra。
//
// Spectra 3.x 會把 linked worktree 的根目錄改成主 checkout（讀根目錄的 .git 檔 → gitdir → commondir）。
// 沒有 .git 的資料夾不會被改向，所以這個 script 在 repo 外建一個只含 .spectra.yaml 的資料夾，
// 把 spec_dir 設成目前 worktree 的絕對路徑，再在那裡執行 spectra。
// 用法與限制見 AGENTS.md「在 git worktree 使用 Spectra」。
//
// 用法：node scripts/spectra-wt.mjs <spectra 子指令與參數>

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);

const REFUSED_COMMANDS = new Set(['init', 'update']);
const NO_GIT_COMMANDS = new Set(['scope', 'drift']);

function runSpectra(cwd) {
  const result = spawnSync('spectra', args, { cwd, stdio: 'inherit' });
  if (result.error) {
    console.error(`spectra-wt：無法執行 spectra（${result.error.message}）`);
    process.exit(1);
  }
  process.exit(result.status ?? 1);
}

function readGitPaths() {
  const result = spawnSync(
    'git',
    ['rev-parse', '--path-format=absolute', '--show-toplevel', '--git-dir', '--git-common-dir'],
    { encoding: 'utf8' },
  );
  if (result.status !== 0) return null;
  const [topLevel, gitDir, commonDir] = result.stdout.trim().split(/\r?\n/);
  return { topLevel, gitDir, commonDir };
}

// 依 worktree 的 .spectra.yaml 產生設定，只把 spec_dir 換成絕對路徑（沒寫時 Spectra 預設 openspec）
function buildConfig(topLevel) {
  const configPath = path.join(topLevel, '.spectra.yaml');
  if (!existsSync(configPath)) {
    console.error(`spectra-wt：找不到 ${configPath}`);
    process.exit(1);
  }
  const lines = readFileSync(configPath, 'utf8').split(/\r?\n/);
  let specDir = 'openspec';
  const rest = lines.filter((line) => {
    const match = /^spec_dir\s*:\s*(.*?)\s*$/.exec(line);
    if (!match) return true;
    specDir = match[1].replace(/^(['"])(.*)\1$/, '$2');
    return false;
  });
  const absoluteSpecDir = path.resolve(topLevel, specDir).replaceAll('\\', '/');
  return [
    '# 由 scripts/spectra-wt.mjs 產生，來源：' + configPath.replaceAll('\\', '/'),
    `spec_dir: ${JSON.stringify(absoluteSpecDir)}`,
    ...rest,
  ].join('\n');
}

function rootDirFor(topLevel) {
  const base = process.env.LOCALAPPDATA ?? path.join(homedir(), '.cache');
  const hash = createHash('sha1').update(topLevel).digest('hex').slice(0, 8);
  return path.join(base, 'spectra-wt', `${path.basename(topLevel)}-${hash}`);
}

const git = readGitPaths();
if (!git || path.resolve(git.gitDir) === path.resolve(git.commonDir)) {
  // 不在 linked worktree：Spectra 本來就會用目前的 checkout
  runSpectra(process.cwd());
}

const command = args.find((arg) => !arg.startsWith('-'));
if (command && REFUSED_COMMANDS.has(command)) {
  console.error(
    `spectra-wt：spectra ${command} 會改寫指令檔，請在主 checkout 執行，不要在 worktree 執行`,
  );
  process.exit(1);
}
if (command && NO_GIT_COMMANDS.has(command)) {
  console.error(
    `spectra-wt：spectra ${command} 在 worktree 模式下沒有 git，結果不完整，請改用 git status / git diff 確認`,
  );
}
if (command === 'task' && args.includes('start')) {
  console.error('spectra-wt：worktree 模式下 task start 沒有 git 基準，不會記錄 touched files');
}

const rootDir = rootDirFor(git.topLevel);
const configFile = path.join(rootDir, '.spectra.yaml');
const config = buildConfig(git.topLevel);
mkdirSync(rootDir, { recursive: true });
if (!existsSync(configFile) || readFileSync(configFile, 'utf8') !== config) {
  writeFileSync(configFile, config);
}
runSpectra(rootDir);
