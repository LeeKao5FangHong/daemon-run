import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { ChangePasswordForm } from './ChangePasswordForm';

async function fill(current: string, next: string, confirm: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('輸入目前密碼'), current);
  await user.type(screen.getByLabelText('新密碼'), next);
  await user.type(screen.getByLabelText('確認新密碼'), confirm);
  await user.tab();
  return user;
}

it('NFR-ACC-01 三欄都正確時送出目前密碼與新密碼', async () => {
  const onSubmit = vi.fn();
  render(<ChangePasswordForm isEditing onEditToggle={vi.fn()} onSubmit={onSubmit} />);

  const user = await fill('old12345', 'new12345', 'new12345');
  await user.click(screen.getByRole('button', { name: '更新密碼' }));

  expect(onSubmit).toHaveBeenCalledWith({ currentPassword: 'old12345', newPassword: 'new12345' });
});

it('新密碼和目前密碼相同時顯示錯誤，不能送出', async () => {
  const onSubmit = vi.fn();
  render(<ChangePasswordForm isEditing onEditToggle={vi.fn()} onSubmit={onSubmit} />);

  await fill('same1234', 'same1234', 'same1234');

  expect(screen.getByText('新密碼不能和目前密碼相同')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '更新密碼' })).toBeDisabled();
});

it('新密碼不符規則或兩次不一致時不能送出', async () => {
  render(<ChangePasswordForm isEditing onEditToggle={vi.fn()} onSubmit={vi.fn()} />);

  await fill('old12345', 'short', 'other');

  expect(screen.getByText('至少 8 碼，需包含英文與數字')).toBeInTheDocument();
  expect(screen.getByText('兩次輸入的密碼不一致')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '更新密碼' })).toBeDisabled();
});

it('AC-ACC-01 目前密碼錯誤時顯示在目前密碼欄下方', () => {
  render(
    <ChangePasswordForm
      isEditing
      onEditToggle={vi.fn()}
      onSubmit={vi.fn()}
      currentPasswordError="目前密碼錯誤"
    />,
  );

  expect(screen.getByLabelText('輸入目前密碼')).toHaveAccessibleDescription(/目前密碼錯誤/);
});

it('沒按筆之前只顯示停用的「密碼」欄，不顯示修改密碼區域', () => {
  render(<ChangePasswordForm isEditing={false} onEditToggle={vi.fn()} onSubmit={vi.fn()} />);

  expect(screen.getByLabelText('密碼')).toBeDisabled();
  expect(screen.queryByRole('heading', { name: '修改密碼' })).not.toBeInTheDocument();
  expect(screen.queryByLabelText('新密碼')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('確認新密碼')).not.toBeInTheDocument();
  expect(screen.queryByText('密碼規則')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '更新密碼' })).not.toBeInTheDocument();
});
