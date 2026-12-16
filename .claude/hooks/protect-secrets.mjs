// PreToolUse hook：擋下讀取或改寫機敏檔案（.env、.env.*、*.secret、secrets.* 等，範例檔除外）。
// 設定在 .claude/settings.json；Claude Code 從 stdin 傳入 { tool_name, tool_input }。
// 擋下時輸出 permissionDecision: deny，Claude 會看到原因並停下來；其他情況不輸出、結束碼 0。
//
// 涵蓋：Read、Edit、Write、MultiEdit、NotebookEdit 的檔案路徑；Grep 指定的路徑或 glob；
//       Bash、PowerShell 指令中出現的機敏檔名。例外：ls、Test-Path、git check-ignore 這類只看檔案在不在的單一指令；
//       以及把機敏檔案複製成同名機敏檔案的單一 cp／Copy-Item（見 isSameNameSecretCopy）。
// 不涵蓋：程式在內部讀檔（例如 push-config.mjs 讀 .env.cloud.local 後只交給子程序、不印出），
//         以及刻意拆開檔名的寫法。這是防止誤讀的護欄，不是沙箱。
import { readFileSync } from 'node:fs';

const EXAMPLE = /\.(example|sample|template)$/i;
const SENSITIVE = [
  /^\.env(\..+)?$/i, // .env、.env.local、.env.test.local、.env.cloud.local
  /^\.env[*?[]/i, // .env*、.env?local 這類萬用字元
  /^\.secrets?(\..+)?$/i, // .secret、.secrets、.secret.json
  /\.secrets?$/i, // app.secret、keys.secrets
  /^secrets?\.[a-z0-9]+$/i, // secrets.json、secret.yaml
];

/** 取路徑最後一段（同時處理 / 與 \） */
const basename = (p) =>
  p
    .replace(/[\\/]+$/, '')
    .split(/[\\/]/)
    .pop() ?? '';

function isSensitive(path) {
  const name = basename(String(path).trim());
  if (!name || EXAMPLE.test(name)) return false;
  return SENSITIVE.some((re) => re.test(name));
}

/** 指令裡看起來像檔名的片段 */
function tokens(command) {
  return command.split(/[\s'"`<>|;&(),=]+/).filter(Boolean);
}

// 只確認檔案在不在、不碰內容的單一指令
const EXISTENCE_ONLY = /^\s*(ls|dir|test\s+-[ef]|Test-Path|git\s+check-ignore)\b[^;&|<>]*$/i;

// 把機敏檔案原樣複製成同名檔案（例如主資料夾的 .env.test.local 複製到 worktree），內容不會進到 Claude 眼前。
// 限定：整行只有一個 cp 或 Copy-Item、恰好兩個路徑、沒有萬用字元、兩邊都是機敏檔案而且檔名相同。
// 複製成其他檔名（例如 notes.txt）會讓內容脫離保護，所以不放行。
const COPY = /^\s*(cp|Copy-Item)\s+([^;&|<>`$]+)$/i;

function isSameNameSecretCopy(command) {
  const match = command.match(COPY);
  if (!match) return false;
  // 去掉 -f、-Force、-Path、-Destination 這類參數，只留路徑
  const paths = tokens(match[2]).filter((t) => !t.startsWith('-'));
  if (paths.length !== 2 || paths.some((p) => /[*?[]/.test(p))) return false;
  const [from, to] = paths;
  return isSensitive(from) && isSensitive(to) && basename(from) === basename(to);
}

function check({ tool_name: tool, tool_input: input = {} }) {
  switch (tool) {
    case 'Read':
    case 'Edit':
    case 'Write':
    case 'MultiEdit':
      return [input.file_path].filter(isSensitive);
    case 'NotebookEdit':
      return [input.notebook_path].filter(isSensitive);
    case 'Grep':
      return [input.path, input.glob].filter((v) => v && isSensitive(v));
    case 'Bash':
    case 'PowerShell': {
      const command = String(input.command ?? '');
      if (EXISTENCE_ONLY.test(command) || isSameNameSecretCopy(command)) return [];
      return [...new Set(tokens(command).filter(isSensitive))];
    }
    default:
      return [];
  }
}

let payload;
try {
  payload = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  // 讀不到輸入時寧可擋下：設定裡 onFailure 也是 block
  process.stderr.write('protect-secrets：無法解析 hook 輸入\n');
  process.exit(2);
}

const hits = check(payload);
if (hits.length > 0) {
  const reason =
    `這個操作會讀取或改寫機敏檔案（${hits.join('、')}），已被 .claude/hooks/protect-secrets.mjs 擋下。` +
    '停下來，不要換別的方式讀寫這個檔案；請告訴使用者需要什麼，由使用者自己處理（例如自己建立或複製這個檔案）。';
  process.stdout.write(
    `${JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: reason,
      },
    })}\n`,
  );
}
