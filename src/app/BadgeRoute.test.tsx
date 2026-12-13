import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { App } from './App';
import { router } from './router';

afterEach(async () => {
  await act(() => router.navigate('/'));
});

it('/badges 顯示徽章列表頁', async () => {
  await act(() => router.navigate('/badges'));
  render(<App />);

  expect(screen.getByRole('heading', { level: 1, name: zhTW.badge.title })).toBeInTheDocument();
  expect(await screen.findByRole('searchbox', { name: zhTW.badge.search })).toBeInTheDocument();
  expect(await screen.findByRole('region', { name: zhTW.badge.group.sport })).toBeInTheDocument();
});
