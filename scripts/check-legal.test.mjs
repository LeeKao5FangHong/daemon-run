import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { checkLegal } from './check-legal.mjs';

const V1 = { version: '2027-01-01', requiresConsent: true };
const versions = { privacy: [V1], terms: [V1], location: [V1] };

const content = ({ version, requiresConsent }, body = '內容') =>
  `---\nversion: ${version}\nsummary: 摘要\nrequiresConsent: ${requiresConsent}\n---\n\n${body}\n`;

describe('條款檔的 PR 檢查（NFR-CONS-02）', () => {
  let root;
  const git = (...args) => execFileSync('git', args, { cwd: root, stdio: 'pipe' });
  const write = (path, text) => writeFileSync(join(root, 'src/legal', path), text);
  const commit = () => {
    git('add', '-A');
    git('commit', '-q', '-m', 'change');
  };
  const check = (list = versions) => checkLegal({ root, base: 'base', versions: list });

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'check-legal-'));
    git('init', '-q');
    git('config', 'user.email', 'test@example.com');
    git('config', 'user.name', 'test');
    git('config', 'core.autocrlf', 'false');
    for (const document of Object.keys(versions)) {
      mkdirSync(join(root, 'src/legal', document), { recursive: true });
      write(`${document}/20270101_initial.md`, content(V1));
    }
    commit();
    git('branch', 'base');
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('AC-CONS-12 沒有改到條款時通過', () => {
    expect(check()).toEqual([]);
  });

  it('AC-CONS-12 修改已發布的版本不通過，並說明要新增一版', () => {
    write('privacy/20270101_initial.md', content(V1, '改過的內容'));
    commit();
    expect(check()).toEqual([
      expect.stringMatching(/privacy\/20270101_initial\.md：.*不可修改.*新日期的檔案/),
    ]);
  });

  it('AC-CONS-12 刪除或改名已發布的版本不通過', () => {
    renameSync(
      join(root, 'src/legal/privacy/20270101_initial.md'),
      join(root, 'src/legal/privacy/20270101_first.md'),
    );
    commit();
    expect(check()).toContainEqual(expect.stringMatching(/20270101_initial\.md：.*不可刪除或改名/));
  });

  it('AC-CONS-12 新增一版並更新清單時通過', () => {
    const v2 = { version: '2027-03-01', requiresConsent: false };
    write('privacy/20270301_fix_typo.md', content(v2));
    commit();
    expect(check({ ...versions, privacy: [V1, v2] })).toEqual([]);
  });

  it('新增檔案但沒更新版本清單時不通過', () => {
    write(
      'privacy/20270301_fix_typo.md',
      content({ version: '2027-03-01', requiresConsent: false }),
    );
    commit();
    expect(check()).toEqual([expect.stringMatching(/LEGAL_VERSIONS\.privacy 不一致/)]);
  });

  it('新版本的日期比已發布的早時不通過', () => {
    const early = { version: '2026-12-01', requiresConsent: true };
    write('privacy/20261201_early.md', content(early));
    commit();
    expect(check({ ...versions, privacy: [early, V1] })).toEqual([
      expect.stringMatching(/20261201_early\.md：.*2027-01-01.*晚/),
    ]);
  });

  it('還有「待填」或不支援的語法時不通過', () => {
    const v2 = { version: '2027-03-01', requiresConsent: true };
    write('terms/20270301_update.md', content(v2, '由（待填：名稱）營運，**重點**'));
    commit();
    const errors = check({ ...versions, terms: [V1, v2] });
    expect(errors).toContainEqual(expect.stringMatching(/還有「待填」/));
    expect(errors).toContainEqual(expect.stringMatching(/不支援的語法/));
  });
});
