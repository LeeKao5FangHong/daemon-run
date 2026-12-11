import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { authService } from '@/lib/auth';

import { zhTW } from '@/locales/zh-TW';

import { App } from './App';

afterEach(() => {
  vi.restoreAllMocks();
});

it('已登入時開啟 / 顯示首頁', async () => {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
    id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
    email: 'ming@example.com',
    emailVerified: true,
    hasProfile: true,
  });
  render(<App />);

  expect(await screen.findByRole('link', { name: zhTW.home.links.overview })).toBeInTheDocument();
});
