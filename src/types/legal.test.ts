import { describe, expect, it } from 'vitest';

import {
  currentVersion,
  LEGAL_VERSIONS,
  pendingDocuments,
  type LegalVersion,
  type LegalVersions,
} from './legal';

const yes = (version: string): LegalVersion => ({ version, requiresConsent: true });
const no = (version: string): LegalVersion => ({ version, requiresConsent: false });

// 只看隱私權政策，另外兩份當作已同意
const withPrivacy = (privacy: LegalVersion[]): LegalVersions => ({
  privacy,
  terms: [yes('2027-01-01')],
  location: [yes('2027-01-01')],
});
const others = [
  { document: 'terms', version: '2027-01-01' },
  { document: 'location', version: '2027-01-01' },
] as const;

describe('需要同意的判斷（FR-CONS-08）', () => {
  it.each([
    ['第一版，沒有同意過', [yes('2027-01-01')], undefined, true],
    ['第一版，已同意', [yes('2027-01-01')], '2027-01-01', false],
    ['AC-CONS-08 新版不需要重新同意', [yes('2027-01-01'), no('2027-03-01')], '2027-01-01', false],
    ['新版不需要重新同意，但從沒同意過', [yes('2027-01-01'), no('2027-03-01')], undefined, true],
    ['AC-CONS-07 新版需要重新同意', [yes('2027-01-01'), yes('2027-03-01')], '2027-01-01', true],
    [
      '同意過需要的那一版，之後的小改版不再問',
      [yes('2027-01-01'), yes('2027-03-01'), no('2027-04-01')],
      '2027-03-01',
      false,
    ],
  ])('%s', (_name, privacy, agreedVersion, isPending) => {
    const agreed = [
      ...others,
      ...(agreedVersion ? [{ document: 'privacy' as const, version: agreedVersion }] : []),
    ];
    expect(pendingDocuments(agreed, withPrivacy(privacy))).toEqual(isPending ? ['privacy'] : []);
  });

  it('沒有任何同意紀錄時三份都需要同意', () => {
    expect(pendingDocuments([])).toEqual(['privacy', 'terms', 'location']);
  });

  it('目前版本是清單的最後一個', () => {
    expect(currentVersion('privacy', withPrivacy([yes('2027-01-01'), no('2027-03-01')]))).toBe(
      '2027-03-01',
    );
    expect(currentVersion('terms')).toBe(LEGAL_VERSIONS.terms.at(-1)?.version);
  });
});
