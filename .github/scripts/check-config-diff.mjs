// 推送 supabase/config.toml 前，判斷雲端 Auth 設定的差異是不是「預期內」：issue #72。
// 用法：node <本檔> <project ref> <新設定的資料夾> [<基準設定的資料夾>]
//   新設定：這次要部署的 checkout；基準設定：上一次成功部署的 checkout（沒有時省略）
//   需要 SUPABASE_ACCESS_TOKEN（或已 npx supabase login），在 repo 根目錄執行
//
// 判斷方式：雲端的每個差異項目，
//   - 只在「新設定 vs 雲端」出現 → 是合併進來的 PR 改的設定，預期內
//   - 也在「基準設定 vs 雲端」出現 → 雲端的值和上次部署的、這次要部署的都不一樣，
//     代表有人在 workflow 以外改過雲端（例如還沒合併的 PR 先推上去測試），推送會把它蓋掉 → 不推
//   - 沒有基準時，任何差異都當成預期外
// 密碼等憑證會被 API 遮蔽（輸出的 masked），config diff 看不出它們的差異。
// 結果寫到 GITHUB_OUTPUT 的 push=true|false；有預期外差異時結束碼 1。
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

const [ref, target, baseline] = process.argv.slice(2);
if (!/^[a-z]{20}$/.test(ref ?? '') || !target) {
  console.error(
    '用法：node check-config-diff.mjs <project ref> <新設定的資料夾> [<基準設定的資料夾>]',
  );
  process.exit(2);
}

/** 雲端與某個資料夾的 config.toml 之間的差異 */
function configDiff(workdir) {
  const output = execFileSync(
    'npx',
    [
      'supabase',
      'config',
      'diff',
      `--remote=${ref}`,
      '--workdir',
      workdir,
      '--output-format',
      'json',
    ],
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
      // npx 在 Windows 是 .cmd，要經過 shell
      shell: process.platform === 'win32',
    },
  );
  // CLI 會先印出提示訊息，JSON 在最後一個以 { 開頭的行
  const json = JSON.parse(output.split(/\r?\n/).findLast((line) => line.startsWith('{')));
  return json.changes ?? [];
}

const log = (text) =>
  process.stdout.write(`${text}
`);
const show = (value) => JSON.stringify(value ?? null);
const describe = (change) =>
  `  ${change.path.join('.')}（${change.class}）\n    雲端：${show(change.remote)}\n    設定：${show(change.local)}`;

const changes = configDiff(target);
const drifted = new Set(baseline ? configDiff(baseline).map((c) => c.path.join('.')) : []);
const unexpected = baseline ? changes.filter((c) => drifted.has(c.path.join('.'))) : changes;

if (changes.length === 0) {
  log('雲端 Auth 設定和這次要部署的 config.toml 一致，不需要 config push。');
} else {
  log(`config push 會改變 ${changes.length} 項：`);
  for (const change of changes) log(describe(change));
}

if (unexpected.length > 0) {
  const reason = baseline
    ? '雲端的值和上一次成功部署的 config.toml 也不一樣，代表有人在 workflow 以外改過雲端（例如還沒合併的 PR 先推上去測試）。推送會蓋掉它們'
    : '找不到上一次成功部署的提交，無法判斷這些差異是不是合併進來的 PR 改的';
  log(`\n::error title=config diff 有預期外的差異::${reason}，所以不推送。`);
  for (const change of unexpected) log(describe(change));
  log(
    '\n處理方式見 supabase/README.md「更新雲端專案」：確認來源後用 /cloud-update 手動處理，或把設定改進 config.toml 走 PR。',
  );
}

if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `push=${changes.length > 0}\n`);
}
process.exit(unexpected.length > 0 ? 1 : 0);
