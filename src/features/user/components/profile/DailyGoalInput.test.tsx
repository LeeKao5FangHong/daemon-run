import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { DailyGoalInput } from './DailyGoalInput';

function setup(value: number | null) {
  const onChange = vi.fn();
  render(<DailyGoalInput value={value} onChange={onChange} />);
  return onChange;
}

it('沒有設定時顯示「未設定」，且不能減少、不能取消目標', () => {
  setup(null);
  expect(screen.getByText('未設定')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '減少 5 分鐘' })).toBeDisabled();
  expect(screen.getByRole('button', { name: '取消目標' })).toBeDisabled();
});

it('從未設定按增加會設成 10 分鐘', async () => {
  const onChange = setup(null);
  await userEvent.click(screen.getByRole('button', { name: '增加 5 分鐘' }));
  expect(onChange).toHaveBeenCalledWith(10);
});

it('每次調整 5 分鐘', async () => {
  const onChange = setup(30);
  await userEvent.click(screen.getByRole('button', { name: '增加 5 分鐘' }));
  await userEvent.click(screen.getByRole('button', { name: '減少 5 分鐘' }));
  expect(onChange).toHaveBeenNthCalledWith(1, 35);
  expect(onChange).toHaveBeenNthCalledWith(2, 25);
});

it('最少 10 分鐘，再減少就回到未設置；最多 180 分鐘，到了就不能再增加', async () => {
  const onChange = vi.fn();
  const { unmount } = render(<DailyGoalInput value={10} onChange={onChange} />);
  await userEvent.click(screen.getByRole('button', { name: '減少 5 分鐘' }));
  expect(onChange).toHaveBeenCalledWith(null);
  unmount();
  render(<DailyGoalInput value={180} onChange={vi.fn()} />);
  expect(screen.getByRole('button', { name: '增加 5 分鐘' })).toBeDisabled();
});

it.each([15, 30, 45, 60])('快選 %i 分鐘', async (minutes) => {
  const onChange = setup(null);
  await userEvent.click(screen.getByRole('button', { name: `${minutes} 分` }));
  expect(onChange).toHaveBeenCalledWith(minutes);
});

it('目前的值對應的快選呈現選取狀態', () => {
  setup(45);
  expect(screen.getByRole('button', { name: '45 分' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: '30 分' })).toHaveAttribute('aria-pressed', 'false');
});

it('取消目標會回傳 null', async () => {
  const onChange = setup(30);
  await userEvent.click(screen.getByRole('button', { name: '取消目標' }));
  expect(onChange).toHaveBeenCalledWith(null);
});
