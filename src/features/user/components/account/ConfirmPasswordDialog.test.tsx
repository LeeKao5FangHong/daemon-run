import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { ConfirmPasswordDialog } from './ConfirmPasswordDialog';

function renderDialog(props: Partial<Parameters<typeof ConfirmPasswordDialog>[0]> = {}) {
  const onConfirm = vi.fn();
  const onClose = vi.fn();
  render(
    <ConfirmPasswordDialog
      isOpen
      confirmLabel="確認刪除"
      onConfirm={onConfirm}
      onClose={onClose}
      {...props}
    />,
  );
  return { onConfirm, onClose };
}

it('NFR-ACC-01 開啟時焦點在密碼欄，沒輸入密碼不能確認', () => {
  renderDialog();

  expect(screen.getByLabelText('密碼')).toHaveFocus();
  expect(screen.getByRole('button', { name: '確認刪除' })).toBeDisabled();
});

it('輸入密碼後按 Enter 送出', async () => {
  const user = userEvent.setup();
  const { onConfirm } = renderDialog();

  await user.type(screen.getByLabelText('密碼'), 'pass1234{Enter}');

  expect(onConfirm).toHaveBeenCalledWith('pass1234');
});

it('送出中按鈕停用並顯示送出中；按取消關閉', async () => {
  const user = userEvent.setup();
  const { onClose } = renderDialog({ isSubmitting: true });

  expect(screen.getByRole('button', { name: '送出中' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: '取消' }));
  expect(onClose).toHaveBeenCalled();
});
