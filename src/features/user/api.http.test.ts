import { afterEach, expect, it, vi } from 'vitest';

import { apiClient } from '@/lib/apiClient';

import { httpUserApi } from './api.http';

const PROFILE = {
  id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
  email: 'ming@example.com',
  nickname: '阿明',
  gender: 'male',
  heightCm: 172,
  weightKg: 65,
  timezone: 'Asia/Taipei',
  unitSystem: 'metric',
  defaultActivityType: 'run',
  dailyGoalMinutes: null,
  deletionRequestedAt: null,
} as const;

afterEach(() => {
  vi.restoreAllMocks();
});

it('FR-PROF-01 讀取呼叫 GET /me/profile', async () => {
  const get = vi.spyOn(apiClient, 'get').mockResolvedValue(PROFILE);

  await expect(httpUserApi.getProfile()).resolves.toEqual(PROFILE);
  expect(get).toHaveBeenCalledWith('/me/profile', expect.anything());
});

it('FR-PROF-04 更新只送要改的欄位到 PATCH /me/profile', async () => {
  const updated = { ...PROFILE, unitSystem: 'imperial' as const };
  const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue(updated);

  await expect(httpUserApi.updateProfile({ unitSystem: 'imperial' })).resolves.toEqual(updated);
  expect(patch).toHaveBeenCalledWith(
    '/me/profile',
    expect.objectContaining({ body: { unitSystem: 'imperial' } }),
  );
});
