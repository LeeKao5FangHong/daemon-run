import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { AddToHomeDialog } from './AddToHomeDialog';

it('AC-AUTH-14 彈窗提供「立即加入」與「稍後再說」', async () => {
  const handleAccept = vi.fn();
  const handleDismiss = vi.fn();
  render(<AddToHomeDialog isOpen onAccept={handleAccept} onDismiss={handleDismiss} />);

  expect(screen.getByRole('dialog', { name: '加到主畫面' })).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: '立即加入' }));
  expect(handleAccept).toHaveBeenCalledOnce();

  await userEvent.click(screen.getByRole('button', { name: '稍後再說' }));
  expect(handleDismiss).toHaveBeenCalledOnce();
});

it('按 Esc 等同「稍後再說」', () => {
  const handleDismiss = vi.fn();
  render(<AddToHomeDialog isOpen onAccept={vi.fn()} onDismiss={handleDismiss} />);

  // jsdom 不會因 Esc 觸發 cancel，直接送出 cancel 事件（同 Dialog.test.tsx）
  screen.getByRole('dialog').dispatchEvent(new Event('cancel', { cancelable: true }));

  expect(handleDismiss).toHaveBeenCalledOnce();
});

it('關閉時不顯示', () => {
  render(<AddToHomeDialog isOpen={false} onAccept={vi.fn()} onDismiss={vi.fn()} />);

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('依設計稿 31b 顯示兩行說明，「稍後再說」在「立即加入」左邊', () => {
  render(<AddToHomeDialog isOpen showManualHint onAccept={vi.fn()} onDismiss={vi.fn()} />);

  const dialog = screen.getByRole('dialog', { name: '加到主畫面' });
  expect(dialog).toHaveTextContent('把 daemon run 放到手機主畫面每天一鍵開始運動冒險！');
  expect(dialog).toHaveTextContent('點選瀏覽器「分享」→「加入主畫面」');
  expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
    '稍後再說',
    '立即加入',
  ]);
});
