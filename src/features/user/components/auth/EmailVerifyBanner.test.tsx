import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { EmailVerifyBanner } from './EmailVerifyBanner';

it('AC-AUTH-05 顯示「請到信箱驗證」提示條與重寄按鈕', async () => {
  const handleResend = vi.fn();
  render(<EmailVerifyBanner onResend={handleResend} />);

  expect(screen.getByRole('status')).toHaveTextContent('請到信箱驗證');
  await userEvent.click(screen.getByRole('button', { name: '重寄驗證信' }));

  expect(handleResend).toHaveBeenCalledOnce();
});

it('NFR-COM-08 重寄中停用按鈕', () => {
  render(<EmailVerifyBanner onResend={vi.fn()} isResending />);

  expect(screen.getByRole('button', { name: '重寄驗證信' })).toBeDisabled();
});
