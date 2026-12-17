import { afterEach, expect, it, vi } from 'vitest';

import { apiClient } from '@/lib/apiClient';

import { httpAccountApi } from './accountApi.http';

afterEach(() => {
  vi.restoreAllMocks();
});

it('FR-ACC-01 修改密碼送出目前密碼與新密碼到 PUT /me/password', async () => {
  const put = vi.spyOn(apiClient, 'put').mockResolvedValue(undefined);

  await httpAccountApi.changePassword({ currentPassword: 'old12345', newPassword: 'new12345' });

  expect(put).toHaveBeenCalledWith('/me/password', {
    body: { currentPassword: 'old12345', newPassword: 'new12345' },
  });
});

it('FR-ACC-02 申請刪除送出密碼到 POST /me/deletion，回傳刪除日期', async () => {
  const result = { deletionRequestedAt: 1_765_000_000_000, deletionScheduledAt: 1_767_592_000_000 };
  const post = vi.spyOn(apiClient, 'post').mockResolvedValue(result);

  await expect(httpAccountApi.requestDeletion('pass1234')).resolves.toEqual(result);
  expect(post).toHaveBeenCalledWith(
    '/me/deletion',
    expect.objectContaining({ body: { password: 'pass1234' } }),
  );
});

it('FR-ACC-03 取消刪除呼叫 DELETE /me/deletion', async () => {
  const del = vi.spyOn(apiClient, 'delete').mockResolvedValue({ cancelled: true });

  await httpAccountApi.cancelDeletion();

  expect(del).toHaveBeenCalledWith('/me/deletion', expect.anything());
});
