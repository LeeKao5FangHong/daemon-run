import { afterEach, expect, it, vi } from 'vitest';

import { apiClient } from '@/lib/apiClient';

import { httpAccessKeysApi } from './accessKeysApi.http';

afterEach(() => {
  vi.restoreAllMocks();
});

const ITEM = {
  id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
  name: 'MCP',
  prefix: 'drk_abcdef',
  createdAt: 1_765_000_000_000,
  expiresAt: null,
  lastUsedAt: null,
};

it('列表讀 GET /me/access-keys，只回傳 items', async () => {
  const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ items: [ITEM] });

  await expect(httpAccessKeysApi.list()).resolves.toEqual([ITEM]);
  expect(get).toHaveBeenCalledWith('/me/access-keys', expect.anything());
});

it('建立送出名稱與有效天數到 POST /me/access-keys', async () => {
  const result = { key: 'drk_x', item: ITEM };
  const post = vi.spyOn(apiClient, 'post').mockResolvedValue(result);

  await expect(
    httpAccessKeysApi.create({
      name: 'MCP',
      expiresInDays: 30,
      password: 'pass1234',
      scopes: ['records'],
    }),
  ).resolves.toEqual(result);
  expect(post).toHaveBeenCalledWith(
    '/me/access-keys',
    expect.objectContaining({
      body: { name: 'MCP', expiresInDays: 30, password: 'pass1234', scopes: ['records'] },
    }),
  );
});

it('使用紀錄讀 GET /me/access-keys/{id}/logs，只回傳 items', async () => {
  const log = { at: 1_765_000_000_000, method: 'GET', path: '/tags', status: 200, ipHint: null };
  const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ items: [log] });

  await expect(httpAccessKeysApi.listLogs(ITEM.id)).resolves.toEqual([log]);
  expect(get).toHaveBeenCalledWith(`/me/access-keys/${ITEM.id}/logs`, expect.anything());
});

it('撤銷呼叫 DELETE /me/access-keys/{id}', async () => {
  const del = vi.spyOn(apiClient, 'delete').mockResolvedValue(undefined);

  await httpAccessKeysApi.revoke(ITEM.id);

  expect(del).toHaveBeenCalledWith(`/me/access-keys/${ITEM.id}`);
});
