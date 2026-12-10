import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';

import { PasswordInput } from './PasswordInput';

it('密碼預設隱藏', () => {
  render(<PasswordInput label="密碼" />);

  expect(screen.getByLabelText('密碼')).toHaveAttribute('type', 'password');
  expect(screen.getByRole('button', { name: '顯示密碼' })).toHaveAttribute('aria-pressed', 'false');
});

it('NFR-COM-06 用鍵盤切換顯示與隱藏密碼', async () => {
  const user = userEvent.setup();
  render(<PasswordInput label="密碼" />);
  const input = screen.getByLabelText('密碼');

  await user.click(input);
  await user.tab();
  const toggle = screen.getByRole('button', { name: '顯示密碼' });
  expect(toggle).toHaveFocus();

  await user.keyboard('{Enter}');
  expect(input).toHaveAttribute('type', 'text');
  expect(toggle).toHaveAttribute('aria-pressed', 'true');

  await user.keyboard(' ');
  expect(input).toHaveAttribute('type', 'password');
  expect(toggle).toHaveAttribute('aria-pressed', 'false');
});

it('NFR-COM-06 密碼欄位的錯誤訊息與欄位關聯', () => {
  render(<PasswordInput label="密碼" error="密碼至少 8 碼" />);

  expect(screen.getByLabelText('密碼')).toHaveAccessibleDescription('密碼至少 8 碼');
});
