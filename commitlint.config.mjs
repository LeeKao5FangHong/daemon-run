// Commit 規範：docs/conventions/commit.md

// 中日韓文字與全形符號在畫面上佔 2 格，計算 header 長度時算 2 字元
const WIDE_CHAR =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}　-〿！-｠￠-￦]/u;

const displayWidth = (text) =>
  [...text].reduce((width, char) => width + (WIDE_CHAR.test(char) ? 2 : 1), 0);

const localRules = {
  // header 寬度上限，中文字算 2 字元（72 字元約等於 36 個中文字）
  'header-max-width': (parsed, when = 'always', max = 72) => {
    const width = displayWidth(parsed.header ?? '');
    const ok = width <= max;
    return [
      when === 'never' ? !ok : ok,
      `header 寬度為 ${width}，不可超過 ${max}（中文字與全形符號算 2）`,
    ];
  },
  // subject 結尾不可有句號（半形「.」與全形「。」都不行）
  'subject-no-full-stop': (parsed, when = 'always', stops = ['.', '。']) => {
    const subject = (parsed.subject ?? '').trimEnd();
    const ok = !stops.some((stop) => subject.endsWith(stop));
    return [when === 'never' ? !ok : ok, `subject 結尾不可加句號（${stops.join('、')}）`];
  },
};

export default {
  extends: ['@commitlint/config-conventional'],
  plugins: [{ rules: localRules }],
  rules: {
    'type-enum': [
      2,
      'always',
      [
        'feat',
        'fix',
        'refactor',
        'perf',
        'docs',
        'test',
        'build',
        'ci',
        'chore',
        'style',
        'revert',
      ],
    ],
    'scope-enum': [
      2,
      'always',
      ['user', 'record', 'history', 'edit', 'notify', 'badge', 'common', 'deps'],
    ],
    'scope-case': [2, 'always', 'lower-case'],
    // subject 使用中文，不檢查英文大小寫
    'subject-case': [0],
    // 改用下方自訂規則：內建規則只能擋一種句號，且中文字只算 1 字元
    'subject-full-stop': [0],
    'header-max-length': [0],
    'subject-no-full-stop': [2, 'always', ['.', '。']],
    'header-max-width': [2, 'always', 72],
    'body-max-line-length': [1, 'always', 100],
  },
};
