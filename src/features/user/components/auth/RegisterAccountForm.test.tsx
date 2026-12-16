import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { RegisterAccountForm } from './RegisterAccountForm';

function renderForm(props: Partial<Parameters<typeof RegisterAccountForm>[0]> = {}) {
  const handlers = { onSubmit: vi.fn(), onGoToLogin: vi.fn(), onChangeEmail: vi.fn() };
  render(<RegisterAccountForm {...handlers} {...props} />);
  return handlers;
}

async function fillValid(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('暱稱'), '阿明');
  await user.type(screen.getByLabelText('信箱'), 'ming@example.com');
  await user.type(screen.getByLabelText('密碼'), 'abcd1234');
  await user.type(screen.getByLabelText('確認密碼'), 'abcd1234');
}

const nextButton = () => screen.getByRole('button', { name: '下一步' });

it('AC-AUTH-01 輸入「abc@」並離開欄位顯示錯誤且「下一步」不可按', async () => {
  const user = userEvent.setup();
  renderForm();

  await user.type(screen.getByLabelText('信箱'), 'abc@');
  await user.tab();

  expect(screen.getByLabelText('信箱')).toHaveAccessibleDescription('信箱格式不正確');
  expect(nextButton()).toBeDisabled();
});

it.each([
  ['abc1234', 'abc1234', '至少 8 碼，需包含英文與數字', '密碼'],
  ['abcdefgh', 'abcdefgh', '至少 8 碼，需包含英文與數字', '密碼'],
  ['12345678', '12345678', '至少 8 碼，需包含英文與數字', '密碼'],
  ['abcd1234', 'abcd1235', '兩次輸入的密碼不一致', '確認密碼'],
])(
  'AC-AUTH-02 密碼 %s／確認 %s 時顯示「%s」，無法進入下一步',
  async (password, confirmPassword, message, field) => {
    const user = userEvent.setup();
    const { onSubmit } = renderForm();

    await user.type(screen.getByLabelText('暱稱'), '阿明');
    await user.type(screen.getByLabelText('信箱'), 'ming@example.com');
    await user.type(screen.getByLabelText('密碼'), password);
    await user.type(screen.getByLabelText('確認密碼'), confirmPassword);
    await user.tab();

    expect(screen.getByLabelText(field)).toHaveAccessibleDescription(message);
    expect(nextButton()).toBeDisabled();
    expect(onSubmit).not.toHaveBeenCalled();
  },
);

it('FR-AUTH-01 欄位都正確時送出暱稱、信箱與密碼', async () => {
  const user = userEvent.setup();
  const { onSubmit } = renderForm();

  await fillValid(user);
  await user.click(nextButton());

  expect(onSubmit).toHaveBeenCalledWith({
    nickname: '阿明',
    email: 'ming@example.com',
    password: 'abcd1234',
  });
});

it('AC-AUTH-03 信箱已註冊時，紅字與格式錯誤同位置顯示在信箱欄，並跳出提示窗', () => {
  renderForm({ isEmailTaken: true });

  expect(screen.getByLabelText('信箱')).toHaveAccessibleDescription('此信箱已註冊');
  expect(screen.getByRole('dialog')).toHaveTextContent('這個信箱已經建立過帳號，要直接登入嗎？');
});

it('AC-AUTH-03 提示窗按「前往登入」呼叫 onGoToLogin', async () => {
  const user = userEvent.setup();
  const { onGoToLogin } = renderForm({ isEmailTaken: true });

  await user.click(screen.getByRole('button', { name: '前往登入' }));

  expect(onGoToLogin).toHaveBeenCalledOnce();
});

it('AC-AUTH-03 按「換一個信箱」後游標回到信箱欄位', async () => {
  const user = userEvent.setup();
  const { onChangeEmail } = renderForm({ isEmailTaken: true });

  await user.click(screen.getByRole('button', { name: '換一個信箱' }));

  expect(onChangeEmail).toHaveBeenCalledOnce();
  expect(screen.getByLabelText('信箱')).toHaveFocus();
});

it('AC-AUTH-03 按 Esc 關掉提示窗後，紅字還在，改了信箱才通知頁面清除', async () => {
  const user = userEvent.setup();
  const { onChangeEmail } = renderForm({ isEmailTaken: true });

  // jsdom 不會把 Esc 變成 cancel 事件，直接送出
  fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByLabelText('信箱')).toHaveAccessibleDescription('此信箱已註冊');
  expect(onChangeEmail).not.toHaveBeenCalled();

  await user.type(screen.getByLabelText('信箱'), 'x');

  expect(onChangeEmail).toHaveBeenCalled();
});

it('NFR-COM-08 送出中時按鈕停用', async () => {
  const user = userEvent.setup();
  renderForm({ isSubmitting: true });

  await fillValid(user);

  expect(screen.getByRole('button', { name: '送出中' })).toBeDisabled();
});

it('FR-AUTH-05 密碼規則清單隨輸入更新', async () => {
  const user = userEvent.setup();
  renderForm();

  expect(screen.getByText('密碼規則')).toBeInTheDocument();

  await user.type(screen.getByLabelText('密碼'), 'abc123');

  expect(screen.getByText('密碼尚未符合規則')).toBeInTheDocument();
  expect(screen.getByText('至少 8 個字元')).toHaveTextContent('至少 8 個字元未符合');
  expect(screen.getByText('包含英文與數字')).toHaveTextContent('包含英文與數字已符合');
});
