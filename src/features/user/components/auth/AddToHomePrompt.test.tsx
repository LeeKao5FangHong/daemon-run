import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { AddToHomePrompt } from './AddToHomePrompt';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('FR-AUTH-13 瀏覽器沒有安裝提示時顯示手動加入說明，按「立即加入」關閉', async () => {
  const user = userEvent.setup();
  render(<AddToHomePrompt />);

  expect(screen.getByRole('dialog', { name: '加到主畫面' })).toHaveTextContent(
    '點選瀏覽器「分享」→「加入主畫面」',
  );

  await user.click(screen.getByRole('button', { name: '立即加入' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('寬版網頁不跳出', () => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query !== 'print',
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  render(<AddToHomePrompt />);

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
