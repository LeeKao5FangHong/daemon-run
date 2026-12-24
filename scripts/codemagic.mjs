#!/usr/bin/env node
// 從命令列操作 Codemagic（#241）：觸發 codemagic.yaml 的流程、等建置結束、下載 ipa／apk、看失敗步驟的記錄。
// 用法見 docs/conventions/app-development.md「用指令操作 Codemagic」，或執行 node scripts/codemagic.mjs help。
//
// API token 放在 .env.codemagic.local（不進版控），一行 CODEMAGIC_API_TOKEN=<token>。
// 來源依序：這個 shell 的環境變數 → 目前 checkout 的 .env.codemagic.local → 主要 checkout 的 .env.codemagic.local。
// token 只放進送往 codemagic.io 的請求標頭，不印出、不寫進檔案，也不送給產物下載網址的其他網域。
//
// API 文件：https://codemagic.io/api/v3/schema（Codemagic API v3）

import { execFileSync } from 'node:child_process';
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
} from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

export const API_BASE = 'https://codemagic.io/api/v3';
const ENV_FILE = '.env.codemagic.local';
const TOKEN_KEY = 'CODEMAGIC_API_TOKEN';
const APP_ID_KEY = 'CODEMAGIC_APP_ID';
const APP_NAME = 'daemon-run';
const POLL_INTERVAL_MS = 30_000;
// 流程的 max_build_duration 是 60 分鐘，再加上排隊的時間
const WAIT_TIMEOUT_MS = 90 * 60_000;
const LOG_MAX_BYTES = 16_384;
const LOG_TAIL_LINES = 40;
const MAX_REDIRECTS = 5;

/** 建置結束時的狀態；其他狀態（queued、building…）表示還在進行 */
export const TERMINAL_STATUSES = new Set(['finished', 'failed', 'canceled', 'timeout', 'skipped']);

const USAGE = `用法：node scripts/codemagic.mjs <指令> [參數]（npm run codemagic -- <指令> [參數]）

  check                                   確認 token 能用，列出 Codemagic 上的 App
  run <流程> [--branch <分支>] [--out <資料夾>]
                                          觸發建置、等它結束，成功就下載產物
  start <流程> [--branch <分支>]          只觸發建置，印出 build id
  status <build id>                       目前狀態與產物
  wait <build id>                         等建置結束；失敗時印出失敗步驟的記錄
  download <build id> [--out <資料夾>]    下載產物（預設 build/codemagic/<流程>-<編號>/）
  log <build id>                          失敗步驟的記錄（每個步驟最後 16 KB）
  cancel <build id>                       取消建置

流程是 codemagic.yaml 的 workflows 底下的名稱，例如 ios-unsigned、ios-testflight、android-dev。
分支預設是目前的分支，Codemagic 建置的是 GitHub 上的版本，要先推送。`;

export class CodemagicError extends Error {
  /** @param {string} message @param {number} [status] HTTP 狀態碼；沒有表示請求沒送到 */
  constructor(message, status) {
    super(message);
    this.name = 'CodemagicError';
    this.status = status;
  }
}

class UsageError extends Error {}

/** 讀 KEY=value 格式的文字中的一個值；值可以用單、雙引號包起來 */
export function readEnvValue(text, name) {
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (match?.[1] === name) return match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return undefined;
}

/** codemagic.yaml 的 workflows 底下第一層的名稱 */
export function listWorkflowIds(yamlText) {
  const ids = [];
  let inWorkflows = false;
  for (const line of yamlText.split(/\r?\n/)) {
    if (/^\s*(#.*)?$/.test(line)) continue;
    if (/^workflows:\s*$/.test(line)) {
      inWorkflows = true;
      continue;
    }
    if (!inWorkflows) continue;
    if (/^\S/.test(line)) break;
    const match = /^ {2}([\w-]+):\s*$/.exec(line);
    if (match) ids.push(match[1]);
  }
  return ids;
}

/** 從 Codemagic 的 App 清單挑出這個專案：沒封存、名稱是 daemon-run 的唯一一個；或沒封存的 App 只有一個 */
export function pickApp(apps) {
  const active = apps.filter((app) => !app.archived);
  const named = active.filter((app) => app.name === APP_NAME);
  if (named.length === 1) return named[0];
  return active.length === 1 ? active[0] : undefined;
}

/** 產物檔名只留最後一段並換掉 Windows 不允許的字元，避免寫到下載資料夾以外 */
export function safeFileName(name) {
  const last = String(name).split(/[\\/]/).pop() ?? '';
  const base = Array.from(last, (ch) =>
    ch.charCodeAt(0) < 0x20 || '<>:"|?*'.includes(ch) ? '_' : ch,
  ).join('');
  return !base || /^\.+$/.test(base) ? 'artifact' : base;
}

/** 只有送往 codemagic.io 的請求帶 token；產物的短期下載網址可能在其他網域 */
export function isCodemagicHost(url) {
  const { protocol, hostname } = new URL(url);
  return (
    protocol === 'https:' && (hostname === 'codemagic.io' || hostname.endsWith('.codemagic.io'))
  );
}

export function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function buildPageUrl(appId, buildId) {
  return `https://codemagic.io/app/${appId}/build/${buildId}`;
}

function describeError(status, data) {
  const detail = [data?.detail, ...(data?.errors ?? []).map((e) => e?.message)]
    .filter(Boolean)
    .join('；');
  if (status === 401 || status === 403) {
    return `Codemagic 拒絕這個 token（HTTP ${status}）。到 Codemagic 重新產生 token，更新 ${ENV_FILE}。`;
  }
  return `Codemagic 回應 HTTP ${status}${detail ? `：${detail}` : ''}`;
}

/**
 * @param {{ token: string, fetchImpl?: typeof fetch }} options
 */
export function createClient({ token, fetchImpl = fetch }) {
  async function request(method, pathname, body) {
    let response;
    try {
      response = await fetchImpl(`${API_BASE}${pathname}`, {
        method,
        headers: {
          'x-auth-token': token,
          accept: 'application/json',
          ...(body ? { 'content-type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (error) {
      throw new CodemagicError(`連不到 Codemagic（${error.message}）`);
    }
    if (response.status === 204) return undefined;
    const text = await response.text();
    let data;
    try {
      data = text ? JSON.parse(text) : undefined;
    } catch {
      data = undefined;
    }
    if (!response.ok)
      throw new CodemagicError(describeError(response.status, data), response.status);
    return data;
  }

  return {
    /** @returns {Promise<Array<{ id: string, name: string, archived: boolean }>>} */
    async listApps() {
      return (await request('GET', '/user/apps?page_size=100')).data;
    },
    /** ssh_access_enabled 關閉：開了遠端連線，建置結束後機器會多留 10 分鐘（停在 Cleaning up） */
    async startBuild(appId, { workflowId, branch }) {
      const result = await request('POST', `/apps/${encodeURIComponent(appId)}/builds`, {
        workflow_id: workflowId,
        branch,
        ssh_access_enabled: false,
      });
      return result.data.id;
    },
    async getBuild(buildId) {
      return (await request('GET', `/builds/${encodeURIComponent(buildId)}`)).data;
    },
    /** @returns {Promise<boolean>} false 表示建置已經結束，沒有取消 */
    async cancelBuild(buildId) {
      try {
        await request('POST', `/builds/${encodeURIComponent(buildId)}/cancel`);
        return true;
      } catch (error) {
        if (error instanceof CodemagicError && error.status === 409) return false;
        throw error;
      }
    },
    async listFailedActions(buildId) {
      return (
        await request(
          'GET',
          `/builds/${encodeURIComponent(buildId)}/actions?status=failed&page_size=100`,
        )
      ).data;
    },
    async getActionLog(buildId, actionId) {
      const pathname = `/builds/${encodeURIComponent(buildId)}/actions/${encodeURIComponent(actionId)}/log?max_bytes=${LOG_MAX_BYTES}`;
      return (await request('GET', pathname)).data;
    },
    /** 下載到 filePath；轉址時自己跟，離開 codemagic.io 後就不帶 token */
    async download(url, filePath) {
      let current = url;
      let response;
      for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
        const headers = isCodemagicHost(current) ? { 'x-auth-token': token } : {};
        try {
          response = await fetchImpl(current, { headers, redirect: 'manual' });
        } catch (error) {
          throw new CodemagicError(`下載失敗（${error.message}）`);
        }
        const location = response.headers.get('location');
        if (response.status < 300 || response.status >= 400 || !location) break;
        await response.body?.cancel();
        current = new URL(location, current).href;
        response = undefined;
      }
      if (!response) throw new CodemagicError('下載失敗：轉址太多次');
      if (!response.ok || !response.body) {
        throw new CodemagicError(`下載失敗（HTTP ${response.status}）`, response.status);
      }
      const partial = `${filePath}.part`;
      try {
        await pipeline(Readable.fromWeb(response.body), createWriteStream(partial));
        renameSync(partial, filePath);
      } catch (error) {
        rmSync(partial, { force: true });
        throw new CodemagicError(`下載失敗（${error.message}）`);
      }
    },
  };
}

/**
 * 每隔 interval 查一次狀態，狀態變了就呼叫 onStatus，直到建置結束。網路暫時失敗時重試 3 次。
 * @returns {Promise<object>} 結束時的 build
 */
export async function waitForBuild(client, buildId, options = {}) {
  const {
    interval = POLL_INTERVAL_MS,
    timeout = WAIT_TIMEOUT_MS,
    onStatus = () => {},
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    now = () => Date.now(),
  } = options;
  const deadline = now() + timeout;
  let lastStatus;
  let failures = 0;
  for (;;) {
    let build;
    try {
      build = await client.getBuild(buildId);
      failures = 0;
    } catch (error) {
      const transient = error instanceof CodemagicError && (!error.status || error.status >= 500);
      failures += 1;
      if (!transient || failures > 3) throw error;
    }
    if (build) {
      if (build.status !== lastStatus) {
        lastStatus = build.status;
        onStatus(build);
      }
      if (TERMINAL_STATUSES.has(build.status)) return build;
    }
    if (now() >= deadline) {
      throw new CodemagicError(`等了 ${Math.round(timeout / 60_000)} 分鐘建置還沒結束，先停止等待`);
    }
    await sleep(interval);
  }
}

// ---- 以下是命令列 ----

const print = (line = '') => process.stdout.write(`${line}\n`);

function git(args) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
}

function tryGit(args) {
  try {
    return git(args);
  } catch {
    return undefined;
  }
}

/** 目前 checkout 與主要 checkout（git worktree list 的第一個）的根目錄 */
function repoRoots() {
  const roots = [git(['rev-parse', '--show-toplevel'])];
  const mainRoot = git(['worktree', 'list', '--porcelain'])
    .split(/\r?\n/)
    .find((line) => line.startsWith('worktree '))
    ?.slice('worktree '.length);
  if (mainRoot && !roots.some((root) => path.resolve(root) === path.resolve(mainRoot))) {
    roots.push(mainRoot);
  }
  return roots;
}

function loadConfig() {
  const config = { token: process.env[TOKEN_KEY] || undefined, appId: process.env[APP_ID_KEY] };
  let source = config.token ? `環境變數 ${TOKEN_KEY}` : undefined;
  for (const root of repoRoots()) {
    if (config.token && config.appId) break;
    const file = path.join(root, ENV_FILE);
    if (!existsSync(file)) continue;
    const text = readFileSync(file, 'utf8');
    if (!config.token) {
      config.token = readEnvValue(text, TOKEN_KEY) || undefined;
      if (config.token) source = file;
    }
    config.appId ||= readEnvValue(text, APP_ID_KEY) || undefined;
  }
  if (!config.token) {
    throw new UsageError(
      [
        `找不到 Codemagic API token。在 repo 根目錄（或主要 checkout 的根目錄）建立 ${ENV_FILE}，寫一行：`,
        `  ${TOKEN_KEY}=<Codemagic 的 API token>`,
        '取得方式見 docs/conventions/app-development.md「用指令操作 Codemagic」。不要把 token 貼到對話或 commit。',
      ].join('\n'),
    );
  }
  return { ...config, source };
}

async function resolveAppId(client, config) {
  if (config.appId) return config.appId;
  const apps = await client.listApps();
  const app = pickApp(apps);
  if (app) return app.id;
  const list = apps.map((a) => `  ${a.id}  ${a.name}${a.archived ? '（已封存）' : ''}`).join('\n');
  throw new UsageError(
    `Codemagic 上找不到唯一一個名為 ${APP_NAME} 的 App，在 ${ENV_FILE} 加一行 ${APP_ID_KEY}=<App 的 id>：\n${list || '  （沒有任何 App，先在 Codemagic 連結 GitHub repo）'}`,
  );
}

function checkWorkflow(workflowId) {
  const file = path.join(git(['rev-parse', '--show-toplevel']), 'codemagic.yaml');
  const ids = existsSync(file) ? listWorkflowIds(readFileSync(file, 'utf8')) : [];
  if (!ids.includes(workflowId)) {
    throw new UsageError(
      `codemagic.yaml 沒有 ${workflowId} 這個流程。可用的有：${ids.join('、') || '（無）'}`,
    );
  }
}

/** 分支要已推送；本機比 GitHub 多出 commit 時提醒（依本機記錄的 origin，不另外 fetch） */
function resolveBranch(requested) {
  const current = tryGit(['rev-parse', '--abbrev-ref', 'HEAD']);
  const branch = requested ?? current;
  if (!branch || branch === 'HEAD') throw new UsageError('目前不在任何分支上，用 --branch 指定');
  if (!tryGit(['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${branch}`])) {
    throw new UsageError(
      `origin 沒有 ${branch} 分支。Codemagic 從 GitHub 取程式碼，先推送這個分支。`,
    );
  }
  if (branch === current) {
    const ahead = Number(
      tryGit(['rev-list', '--count', `refs/remotes/origin/${branch}..HEAD`]) ?? 0,
    );
    if (ahead > 0) {
      console.warn(
        `注意：有 ${ahead} 個 commit 還沒推送，Codemagic 會建置 GitHub 上的版本，不含這些 commit。`,
      );
    }
  }
  return branch;
}

function describeBuild(build) {
  const lines = [
    `流程：${build.workflow?.id}（第 ${build.index} 次）  分支：${build.branch ?? '-'}  狀態：${build.status}`,
  ];
  if (build.commit?.hash) lines.push(`commit：${String(build.commit.hash).slice(0, 7)}`);
  if (build.failure_message) lines.push(`原因：${build.failure_message}`);
  for (const artifact of build.artifacts ?? []) {
    lines.push(`產物：${artifact.name}（${formatBytes(artifact.size_in_bytes)}）`);
  }
  return lines.join('\n');
}

function elapsed(build) {
  if (!build.started_at) return '';
  const end = build.finished_at ? Date.parse(build.finished_at) : Date.now();
  const minutes = Math.max(0, Math.round((end - Date.parse(build.started_at)) / 60_000));
  return `，經過 ${minutes} 分鐘`;
}

async function printFailedLogs(client, buildId, tailLines) {
  const actions = await client.listFailedActions(buildId);
  if (actions.length === 0) {
    print('沒有失敗的步驟。');
    return;
  }
  for (const action of actions) {
    print(`\n===== 失敗的步驟：${action.name}`);
    const log = await client.getActionLog(buildId, action.id);
    if (log.state !== 'available' || !log.text) {
      print(`（記錄目前拿不到：${log.state}）`);
      continue;
    }
    const lines = log.text.replace(/\s+$/, '').split(/\r?\n/);
    const shown = tailLines ? lines.slice(-tailLines) : lines;
    if (shown.length < lines.length || log.truncated) print('…（前面省略）');
    print(shown.join('\n'));
  }
}

async function downloadArtifacts(client, build, outOption) {
  const artifacts = build.artifacts ?? [];
  if (artifacts.length === 0) {
    print('這次建置沒有產物。');
    return [];
  }
  const root = git(['rev-parse', '--show-toplevel']);
  const dir = path.resolve(
    root,
    outOption ?? path.join('build', 'codemagic', `${build.workflow?.id ?? 'build'}-${build.index}`),
  );
  mkdirSync(dir, { recursive: true });
  const files = [];
  for (const artifact of artifacts) {
    const file = path.join(dir, safeFileName(artifact.name));
    print(`下載 ${artifact.name}（${formatBytes(artifact.size_in_bytes)}）…`);
    await client.download(artifact.short_lived_download_url, file);
    files.push(file);
  }
  print(`已下載到 ${dir}`);
  for (const file of files) print(`  ${file}`);
  return files;
}

function parseArgs(argv) {
  const positional = [];
  const options = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--branch' || arg === '--out') {
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) throw new UsageError(`${arg} 後面要接值`);
      options[arg.slice(2)] = value;
      i += 1;
    } else if (arg.startsWith('--')) {
      throw new UsageError(`不認得的參數 ${arg}`);
    } else {
      positional.push(arg);
    }
  }
  return { command: positional[0], args: positional.slice(1), options };
}

function requireArg(value, name) {
  if (!value) throw new UsageError(`缺少${name}\n\n${USAGE}`);
  return value;
}

/** @returns {Promise<number>} exit code */
export async function main(argv) {
  const { command, args, options } = parseArgs(argv);
  if (!command || command === 'help' || command === '--help') {
    print(USAGE);
    return command ? 0 : 2;
  }
  const config = loadConfig();
  const client = createClient({ token: config.token });

  const waitAndReport = async (buildId) => {
    const build = await waitForBuild(client, buildId, {
      onStatus: (b) => print(`[${new Date().toLocaleTimeString()}] ${b.status}${elapsed(b)}`),
    });
    print(describeBuild(build));
    if (build.status !== 'finished') {
      await printFailedLogs(client, buildId, LOG_TAIL_LINES);
      print(`\n完整記錄：node scripts/codemagic.mjs log ${buildId}`);
    }
    return build;
  };

  switch (command) {
    case 'check': {
      print(`token：已從 ${config.source} 取得`);
      const apps = await client.listApps();
      for (const app of apps) print(`  ${app.id}  ${app.name}${app.archived ? '（已封存）' : ''}`);
      const appId = config.appId ?? pickApp(apps)?.id;
      if (!appId) {
        print(`找不到要用的 App，在 ${ENV_FILE} 設定 ${APP_ID_KEY}`);
        return 1;
      }
      print(`使用的 App：${appId}`);
      const lastBuildId = apps.find((app) => app.id === appId)?.last_build_id;
      if (lastBuildId)
        print(`最近一次建置：${lastBuildId}（node scripts/codemagic.mjs status ${lastBuildId}）`);
      return 0;
    }
    case 'start':
    case 'run': {
      const workflowId = requireArg(args[0], '流程名稱');
      checkWorkflow(workflowId);
      const branch = resolveBranch(options.branch);
      const appId = await resolveAppId(client, config);
      const buildId = await client.startBuild(appId, { workflowId, branch });
      print(`已觸發 ${workflowId}（${branch}）：build id ${buildId}`);
      print(buildPageUrl(appId, buildId));
      if (command === 'start') return 0;
      const build = await waitAndReport(buildId);
      if (build.status !== 'finished') return 1;
      await downloadArtifacts(client, build, options.out);
      return 0;
    }
    case 'status': {
      const build = await client.getBuild(requireArg(args[0], ' build id'));
      print(describeBuild(build));
      return 0;
    }
    case 'wait': {
      const build = await waitAndReport(requireArg(args[0], ' build id'));
      return build.status === 'finished' ? 0 : 1;
    }
    case 'download': {
      const build = await client.getBuild(requireArg(args[0], ' build id'));
      if (!TERMINAL_STATUSES.has(build.status)) {
        throw new UsageError(`建置還在進行（${build.status}），結束後再下載`);
      }
      await downloadArtifacts(client, build, options.out);
      return 0;
    }
    case 'log': {
      await printFailedLogs(client, requireArg(args[0], ' build id'));
      return 0;
    }
    case 'cancel': {
      const canceled = await client.cancelBuild(requireArg(args[0], ' build id'));
      print(canceled ? '已取消。' : '建置已經結束，沒有取消。');
      return 0;
    }
    default:
      throw new UsageError(`不認得的指令 ${command}\n\n${USAGE}`);
  }
}

const invokedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  main(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (error) => {
      console.error(
        error instanceof UsageError || error instanceof CodemagicError ? error.message : error,
      );
      process.exitCode = error instanceof UsageError ? 2 : 1;
    },
  );
}
