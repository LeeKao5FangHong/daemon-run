import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { LoadingState } from './LoadingState';
import { Toast } from './Toast';

afterEach(() => {
  vi.useRealTimers();
});

it('NFR-COM-08 載入超過 300 ms 才顯示載入中', () => {
  vi.useFakeTimers();
  render(<LoadingState />);

  act(() => vi.advanceTimersByTime(299));
  expect(screen.queryByText(zhTW.state.loading)).not.toBeInTheDocument();

  act(() => vi.advanceTimersByTime(1));
  expect(screen.getByText(zhTW.state.loading)).toBeInTheDocument();
});

it('角色和點只有載入時會動', () => {
  vi.useFakeTimers();
  const { container, rerender } = render(<LoadingState />);
  act(() => vi.advanceTimersByTime(300));
  expect(container.querySelector('.is-moving')).not.toBeNull();
  expect(container.querySelectorAll('.loading-dot')).toHaveLength(3);

  rerender(<LoadingState isLoading={false} />);
  expect(container.querySelector('.is-moving')).toBeNull();
  expect(container.querySelector('.loading-dot')).toBeNull();
  const still = container.innerHTML;
  act(() => vi.advanceTimersByTime(500));
  expect(container.innerHTML).toBe(still);
});

it('NFR-COM-08 錯誤畫面用一般用語並可重試', async () => {
  const handleRetry = vi.fn();
  render(<ErrorState onRetry={handleRetry} />);

  expect(screen.getByRole('alert')).toHaveTextContent(zhTW.state.errorTitle);
  await userEvent.click(screen.getByRole('button', { name: zhTW.state.retry }));

  expect(handleRetry).toHaveBeenCalledOnce();
});

it('空資料畫面提供主要動作', async () => {
  const handleAction = vi.fn();
  render(
    <EmptyState
      title="還沒有運動紀錄"
      description="新增第一筆，就能在這裡看到"
      actionLabel="新增紀錄"
      onAction={handleAction}
    />,
  );

  await userEvent.click(screen.getByRole('button', { name: '新增紀錄' }));

  expect(handleAction).toHaveBeenCalledOnce();
});

it('提示條 5 秒後通知消失，且不搶焦點', () => {
  vi.useFakeTimers();
  const handleDismiss = vi.fn();
  render(<Toast message="已成功儲存" onDismiss={handleDismiss} />);

  expect(screen.getByRole('status')).toHaveTextContent('已成功儲存');
  expect(document.body).toHaveFocus();
  act(() => vi.advanceTimersByTime(5000));

  expect(handleDismiss).toHaveBeenCalledOnce();
});

it('提示條預設在下方，可改為顯示在上方', () => {
  const { rerender } = render(<Toast message="已驗證完成" onDismiss={vi.fn()} />);
  // 下方的提示條會讓出橫幅的高度（--toast-lift），沒有橫幅時是 1.5rem
  expect(screen.getByRole('status')).toHaveClass('bottom-[calc(1.5rem+var(--toast-lift,0px))]');

  rerender(<Toast message="已驗證完成" onDismiss={vi.fn()} position="top" />);
  expect(screen.getByRole('status')).toHaveClass('top-6', 'bottom-auto');
  expect(screen.getByRole('status')).not.toHaveClass('bottom-[calc(1.5rem+var(--toast-lift,0px))]');
});

it('提示條消失時先慢慢淡出，淡完才移除', () => {
  vi.useFakeTimers();
  const { rerender } = render(<Toast message="已成功儲存" onDismiss={() => {}} />);
  act(() => vi.advanceTimersByTime(50));
  expect(screen.getByText('已成功儲存')).toHaveClass('opacity-100');

  rerender(<Toast onDismiss={() => {}} />);
  expect(screen.getByText('已成功儲存')).toHaveClass('opacity-0', 'duration-700');

  act(() => vi.advanceTimersByTime(700));
  expect(screen.queryByText('已成功儲存')).not.toBeInTheDocument();
});
