import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { EmailVerifyBanner } from './EmailVerifyBanner';

it('AC-AUTH-05 顯示「請到信箱驗證」提示條與重寄按鈕', async () => {
  const handleResend = vi.fn();
  render(<EmailVerifyBanner onResend={handleResend} />);

  expect(screen.getByRole('status')).toHaveTextContent('請到信箱驗證');
  await userEvent.click(screen.getByRole('button', { name: '沒收到驗證信？' }));

  expect(handleResend).toHaveBeenCalledOnce();
});

it('可以換成其他提示文字', () => {
  render(<EmailVerifyBanner onResend={vi.fn()} message="請先到信箱完成驗證" />);

  expect(screen.getByRole('status')).toHaveTextContent('請先到信箱完成驗證');
});

it('NFR-COM-08 重寄中停用按鈕', () => {
  render(<EmailVerifyBanner onResend={vi.fn()} isResending />);

  expect(screen.getByRole('button', { name: '沒收到驗證信？' })).toBeDisabled();
});
