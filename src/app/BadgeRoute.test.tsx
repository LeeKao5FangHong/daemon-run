import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { authService } from '@/lib/auth';

import { zhTW } from '@/locales/zh-TW';

import { App } from './App';
import { router } from './router';

afterEach(async () => {
  vi.restoreAllMocks();
  await act(() => router.navigate('/'));
});

it('/badges 顯示徽章列表頁', async () => {
  // 徽章頁要登入才能進去（AuthGuard）
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
    id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
    email: 'ming@example.com',
    emailVerified: true,
    hasProfile: true,
    hasPassword: true,
    googleLinked: false,
  });
  await act(() => router.navigate('/badges'));
  render(<App />);

  expect(
    await screen.findByRole('heading', { level: 1, name: zhTW.badge.title }, { timeout: 5000 }),
  ).toBeInTheDocument();
  expect(await screen.findByRole('searchbox', { name: zhTW.badge.search })).toBeInTheDocument();
  expect(await screen.findByRole('region', { name: zhTW.badge.group.sport })).toBeInTheDocument();
});
