import { describe, expect, it } from 'vitest';

import { extractUid, normalizeUidInput, uidLink } from './uidText';

describe('extractUid', () => {
  it('整段分享文字：取出「UID：」後面的 9 碼', () => {
    expect(extractUid('我有遊玩 daemon run，快來加我吧～我的 UID：715036482\nhttps://x.test')).toBe(
      '715036482',
    );
  });

  it('加好友連結：取出 uid 參數；小寫也可以', () => {
    expect(extractUid('https://x.test/friends/add?uid=428153907')).toBe('428153907');
  });

  it('單純的 9 碼，前後有空白或標點也可以', () => {
    expect(extractUid('  284615037。')).toBe('284615037');
  });

  it('連結與標示都有時，以連結為準', () => {
    expect(extractUid('UID：111111111 https://x.test/?uid=222222222')).toBe('222222222');
  });

  it('找不到、或夾在更長的英數字裡就不算', () => {
    expect(extractUid('hello world')).toBeNull();
    expect(extractUid('1234567890123')).toBeNull();
  });

  it('不是 9 位數字（有英文字母、位數不對）不算 UID', () => {
    expect(extractUid('UID：ABCD01234')).toBeNull();
    expect(extractUid('UID：12345678')).toBeNull();
  });
});

describe('normalizeUidInput', () => {
  it('認得出 UID 就取出；認不出就只留數字、最多 9 碼', () => {
    expect(normalizeUidInput('我的 UID：428153907')).toBe('428153907');
    expect(normalizeUidInput('12-3 4')).toBe('1234');
    expect(normalizeUidInput('a1b2c3d4e5f6g7h8i9j0')).toBe('123456789');
    expect(normalizeUidInput('')).toBe('');
  });
});

describe('uidLink', () => {
  it('帶 uid 參數的加好友連結', () => {
    expect(uidLink('428153907', 'https://app.test')).toBe(
      'https://app.test/friends/add?uid=428153907',
    );
  });
});
