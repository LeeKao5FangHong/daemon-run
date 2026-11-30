import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { App } from './App';

it('首頁顯示專案名稱', () => {
  render(<App />);

  expect(screen.getByRole('heading', { name: zhTW.app.name })).toBeInTheDocument();
});
