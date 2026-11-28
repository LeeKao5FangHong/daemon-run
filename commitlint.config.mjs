// Commit 規範：docs/conventions/commit.md
export default {
  extends: ['@commitlint/config-conventional'],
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
    'subject-full-stop': [2, 'never', '。'],
    'header-max-length': [2, 'always', 72],
    'body-max-line-length': [1, 'always', 100],
  },
};
