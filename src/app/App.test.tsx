import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { App } from './App';

it('開啟 / 顯示首頁', async () => {
  render(<App />);

  expect(await screen.findByRole('link', { name: zhTW.home.links.overview })).toBeInTheDocument();
});
