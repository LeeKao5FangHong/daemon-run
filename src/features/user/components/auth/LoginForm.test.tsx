import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { LoginForm } from './LoginForm';

it('AC-AUTH-08 帳密錯誤時兩個欄位標紅，密碼欄下方顯示「信箱或密碼錯誤，請再試一次」', () => {
  render(<LoginForm onSubmit={vi.fn()} isCredentialsInvalid />);

  expect(screen.getByLabelText('信箱')).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByLabelText('信箱')).toHaveAccessibleDescription('信箱或密碼錯誤，請再試一次');
  expect(screen.getByLabelText('密碼')).toHaveAccessibleDescription('信箱或密碼錯誤，請再試一次');
});

it('NFR-COM-08 其他錯誤顯示在表單上方，欄位不標紅', () => {
  render(<LoginForm onSubmit={vi.fn()} errorMessage="請檢查網路連線後再試一次" />);

  expect(screen.getByRole('alert')).toHaveTextContent('請檢查網路連線後再試一次');
  expect(screen.getByLabelText('信箱')).not.toHaveAttribute('aria-invalid');
});

it('沒有錯誤時不顯示訊息', () => {
  render(<LoginForm onSubmit={vi.fn()} />);

  expect(screen.getByRole('alert')).toBeEmptyDOMElement();
});

it('FR-AUTH-06 填好信箱與密碼後送出', async () => {
  const user = userEvent.setup();
  const handleSubmit = vi.fn();
  render(<LoginForm onSubmit={handleSubmit} />);

  const button = screen.getByRole('button', { name: '登入' });
  expect(button).toBeDisabled();

  await user.type(screen.getByLabelText('信箱'), 'ming@example.com');
  await user.type(screen.getByLabelText('密碼'), 'abcd1234');
  await user.click(button);

  expect(handleSubmit).toHaveBeenCalledWith({ email: 'ming@example.com', password: 'abcd1234' });
});

it('NFR-COM-06 沒填密碼並離開欄位時，錯誤與欄位關聯', async () => {
  const user = userEvent.setup();
  render(<LoginForm onSubmit={vi.fn()} />);

  await user.click(screen.getByLabelText('密碼'));
  await user.tab();

  expect(screen.getByLabelText('密碼')).toHaveAccessibleDescription('請輸入密碼');
});
