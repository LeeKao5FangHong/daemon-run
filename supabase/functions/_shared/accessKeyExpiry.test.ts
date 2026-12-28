// 個人存取金鑰到期提醒（#252）：到期前 3 天發一則 App 內通知，每把金鑰只提醒一次。
import { describe, expect, it } from 'vitest';

import {
  runAccessKeyExpiryReminders,
  type AccessKeyExpiryStore,
  type ExpiringAccessKey,
} from './accessKeyExpiry.ts';
import type { NewNotification } from './notify.ts';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-12-26T01:00:00Z');

function key(id: string, overrides: Partial<ExpiringAccessKey> = {}): ExpiringAccessKey {
  return {
    keyId: id,
    userId: 'user-1',
    name: '筆電 MCP',
    createdAt: NOW - 60 * DAY,
    expiresAt: NOW + 2 * DAY,
    timeZone: 'Asia/Taipei',
    ...overrides,
  };
}

function fakeStore(keys: ExpiringAccessKey[]) {
  const created: NewNotification[] = [];
  const seen = new Set<string>();
  const ranges: [number, number][] = [];
  const store: AccessKeyExpiryStore = {
    expiring: async (from, to) => {
      ranges.push([from, to]);
      return keys;
    },
    create: async (input) => {
      if (input.dedupeKey && seen.has(input.dedupeKey)) return null;
      if (input.dedupeKey) seen.add(input.dedupeKey);
      created.push(input);
      return `n${created.length}`;
    },
  };
  return { store, created, ranges };
}

describe('runAccessKeyExpiryReminders', () => {
  it('查的是現在到 3 天後之間到期的金鑰', async () => {
    const { store, ranges } = fakeStore([]);

    await runAccessKeyExpiryReminders(store, NOW);

    expect(ranges).toEqual([[NOW, NOW + 3 * DAY]]);
  });

  it('發一則只有 App 內的帳號安全通知，內容有名稱與到期日，沒有金鑰', async () => {
    const { store, created } = fakeStore([key('k1')]);

    const result = await runAccessKeyExpiryReminders(store, NOW);

    expect(result).toEqual({ created: 1 });
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({
      userId: 'user-1',
      type: 'account_security',
      title: '個人存取金鑰即將到期',
      link: '/profile',
      channelsOverride: ['in_app'],
      dedupeKey: 'access_key_expiring:k1',
    });
    expect(created[0]!.body).toContain('筆電 MCP');
    expect(created[0]!.body).toContain('2026/12/28');
    expect(JSON.stringify(created[0])).not.toContain('drk_');
  });

  it('每把金鑰只提醒一次：排程重跑不會重複', async () => {
    const { store, created } = fakeStore([key('k1')]);

    await runAccessKeyExpiryReminders(store, NOW);
    const second = await runAccessKeyExpiryReminders(store, NOW + DAY);

    expect(second).toEqual({ created: 0 });
    expect(created).toHaveLength(1);
  });

  it('有效期限不超過 3 天的金鑰不提醒（建立當下就在提醒範圍內）', async () => {
    const { store, created } = fakeStore([
      key('k1', { createdAt: NOW - DAY, expiresAt: NOW + 2 * DAY }),
      key('k2', { createdAt: NOW - 2 * DAY, expiresAt: NOW + DAY }),
    ]);

    const result = await runAccessKeyExpiryReminders(store, NOW);

    expect(result).toEqual({ created: 0 });
    expect(created).toEqual([]);
  });

  it('一把失敗不影響其他金鑰', async () => {
    const { store, created } = fakeStore([key('bad'), key('good')]);
    const create = store.create;
    store.create = async (input) => {
      if (input.dedupeKey === 'access_key_expiring:bad') throw new Error('db down');
      return create(input);
    };

    const result = await runAccessKeyExpiryReminders(store, NOW);

    expect(result).toEqual({ created: 1 });
    expect(created.map((n) => n.dedupeKey)).toEqual(['access_key_expiring:good']);
  });
});
