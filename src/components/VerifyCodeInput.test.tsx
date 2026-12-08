import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { VerifyCodeInput } from './VerifyCodeInput';

afterEach(() => {
  vi.useRealTimers();
});

type HarnessProps = {
  onComplete?: (code: string) => void;
  onResend?: () => void;
  remainingAttempts?: number;
};

// 受控元件，測試時自己保存輸入的值
function Harness({ onComplete, onResend = vi.fn(), remainingAttempts }: HarnessProps) {
  const [code, setCode] = useState('');
  return (
    <>
      <VerifyCodeInput
        value={code}
        onChange={setCode}
        onComplete={onComplete}
        onResend={onResend}
        remainingAttempts={remainingAttempts}
      />
      <output aria-label="目前的值">{code}</output>
    </>
  );
}

const digitInput = (position: number) => screen.getByLabelText(`驗證碼第 ${position} 位`);
const currentValue = () => screen.getByLabelText('目前的值').textContent;

it('FR-AUTH-09 輸入後自動跳下一格，填滿 6 位時通知', async () => {
  const user = userEvent.setup();
  const handleComplete = vi.fn();
  render(<Harness onComplete={handleComplete} />);

  await user.click(digitInput(1));
  await user.keyboard('1');
  expect(digitInput(2)).toHaveFocus();

  await user.keyboard('23456');

  expect(currentValue()).toBe('123456');
  expect(handleComplete).toHaveBeenCalledWith('123456');
});

it('可整串貼上，非數字會被忽略', async () => {
  const user = userEvent.setup();
  const handleComplete = vi.fn();
  render(<Harness onComplete={handleComplete} />);

  await user.click(digitInput(1));
  await user.paste('12 34-56');

  expect(currentValue()).toBe('123456');
  expect(handleComplete).toHaveBeenCalledWith('123456');
});

it('在空白格按退格會清掉上一格並回到上一格', async () => {
  const user = userEvent.setup();
  render(<Harness />);

  await user.click(digitInput(1));
  await user.keyboard('12');
  expect(digitInput(3)).toHaveFocus();

  await user.keyboard('{Backspace}');

  expect(currentValue()).toBe('1');
  expect(digitInput(2)).toHaveFocus();
});

it('AC-AUTH-15 輸錯時顯示「驗證碼錯誤，請重新輸入（剩餘 2 次）」並與欄位關聯', () => {
  render(<Harness remainingAttempts={2} />);

  expect(screen.getByRole('group', { name: '驗證碼' })).toHaveAccessibleDescription(
    '驗證碼錯誤，請重新輸入（剩餘 2 次）',
  );
  expect(digitInput(1)).toHaveAttribute('aria-invalid', 'true');
});

it('AC-AUTH-16 60 秒內不可按並顯示剩餘秒數，滿 60 秒後可按並重新計時', () => {
  vi.useFakeTimers();
  const handleResend = vi.fn();
  render(<Harness onResend={handleResend} />);

  expect(screen.getByRole('button', { name: '沒收到？ 60 秒後可重新發送' })).toBeDisabled();

  act(() => vi.advanceTimersByTime(59_000));
  expect(screen.getByRole('button', { name: '沒收到？ 1 秒後可重新發送' })).toBeDisabled();

  act(() => vi.advanceTimersByTime(1_000));
  const resend = screen.getByRole('button', { name: '重新發送驗證碼' });
  expect(resend).toBeEnabled();

  act(() => resend.click());

  expect(handleResend).toHaveBeenCalledOnce();
  expect(screen.getByRole('button', { name: '沒收到？ 60 秒後可重新發送' })).toBeDisabled();
});
