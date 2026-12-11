import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { RegisterSuccessPage } from './RegisterSuccessPage';

afterEach(() => {
  vi.useRealTimers();
});

it('AC-AUTH-06 剛驗證完成時上方 toast 顯示「已驗證完成」', () => {
  vi.useFakeTimers();
  render(<RegisterSuccessPage isJustVerified onCreateCharacter={vi.fn()} />);

  const toast = screen.getByRole('status');
  expect(toast).toHaveTextContent('已驗證完成');
  expect(toast).toHaveClass('top-6');
  expect(screen.getByRole('heading', { name: '註冊成功！' })).toBeInTheDocument();
  expect(screen.getByText(/接下來，一起建立\s*屬於你的冒險角色吧/)).toBeInTheDocument();

  // 5 秒後開始淡出，再 0.7 秒才移除
  act(() => vi.advanceTimersByTime(5000));
  act(() => vi.advanceTimersByTime(700));
  expect(toast).not.toHaveTextContent('已驗證完成');
});

it('不是剛驗證完成時不顯示 toast', () => {
  render(<RegisterSuccessPage onCreateCharacter={vi.fn()} />);

  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});

it('FR-AUTH-13 按「建立角色」進入第二步', async () => {
  const handleCreate = vi.fn();
  render(<RegisterSuccessPage onCreateCharacter={handleCreate} />);

  await userEvent.click(screen.getByRole('button', { name: '建立角色' }));

  expect(handleCreate).toHaveBeenCalledOnce();
});
