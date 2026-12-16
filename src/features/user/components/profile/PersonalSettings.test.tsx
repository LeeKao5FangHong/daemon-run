import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it } from 'vitest';

import { isDark } from '@/lib/theme';

import { PersonalSettings } from './PersonalSettings';

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

it('「深色模式」開關：打開後記在這個瀏覽器，重新載入頁面仍是開啟', async () => {
  const first = render(<PersonalSettings />);
  const night = () => screen.getByRole('switch', { name: '深色模式' });
  expect(night()).not.toBeChecked();

  await userEvent.click(night());
  expect(night()).toBeChecked();
  expect(localStorage.getItem('daemon-run:theme')).toBe('dark');
  expect(document.documentElement.dataset.theme).toBe('dark');

  first.unmount();
  render(<PersonalSettings />);
  expect(isDark()).toBe(true);
  expect(night()).toBeChecked();

  await userEvent.click(night());
  expect(night()).not.toBeChecked();
  expect(localStorage.getItem('daemon-run:theme')).toBe('light');
});
