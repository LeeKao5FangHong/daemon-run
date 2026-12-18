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

it('「運動時使用 GPS」開關：關掉後記在這個瀏覽器', async () => {
  render(<PersonalSettings />);
  const gps = () => screen.getByRole('switch', { name: '運動時使用 GPS' });
  expect(gps()).toBeChecked();

  await userEvent.click(gps());
  expect(gps()).not.toBeChecked();
  expect(localStorage.getItem('daemon-run:gps')).toBe('off');
});

it('瀏覽器封鎖定位時開關顯示為關，並說明如何開啟', async () => {
  const status = {
    state: 'denied',
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  };
  Object.defineProperty(navigator, 'permissions', {
    configurable: true,
    value: { query: () => Promise.resolve(status) },
  });
  render(<PersonalSettings />);

  expect(await screen.findByText(/定位已被瀏覽器封鎖/)).toBeInTheDocument();
  expect(screen.getByRole('switch', { name: '運動時使用 GPS' })).not.toBeChecked();
  Reflect.deleteProperty(navigator, 'permissions');
});

it('GPS 開著時「一律不／詢問」停用；關掉後可選，記在這個瀏覽器', async () => {
  render(<PersonalSettings />);
  const never = () => screen.getByRole('button', { name: '一律不' });
  expect(never()).toBeDisabled();

  await userEvent.click(screen.getByRole('switch', { name: '運動時使用 GPS' }));
  await userEvent.click(never());
  expect(never()).toHaveAttribute('aria-pressed', 'true');
  expect(localStorage.getItem('daemon-run:gps-never-ask')).toBe('true');
});

it('GPS 開關重新打開後，切換回到預設的「詢問」', async () => {
  render(<PersonalSettings />);
  const gps = () => screen.getByRole('switch', { name: '運動時使用 GPS' });

  await userEvent.click(gps());
  await userEvent.click(screen.getByRole('button', { name: '一律不' }));
  await userEvent.click(gps());
  await userEvent.click(gps());
  expect(screen.getByRole('button', { name: '詢問' })).toHaveAttribute('aria-pressed', 'true');
});
