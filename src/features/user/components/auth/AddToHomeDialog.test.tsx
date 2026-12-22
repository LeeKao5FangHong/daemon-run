import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { AddToHomeDialog } from './AddToHomeDialog';

const text = zhTW.auth.addToHome;

afterEach(() => {
  vi.restoreAllMocks();
});

it('AC-AUTH-14 iPhone 顯示分步教學，只有「知道了」', () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('iPhone');
  const handleClose = vi.fn();
  render(<AddToHomeDialog isOpen onClose={handleClose} />);

  const dialog = screen.getByRole('dialog', { name: text.title });
  for (const step of text.iosSteps) expect(dialog).toHaveTextContent(step);
  expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['知道了']);

  fireEvent.click(screen.getByRole('button', { name: '知道了' }));
  expect(handleClose).toHaveBeenCalledOnce();
});

it('其他手機顯示另一組步驟', () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Android');
  render(<AddToHomeDialog isOpen onClose={vi.fn()} />);

  expect(screen.getByRole('dialog')).toHaveTextContent(text.otherSteps[1]);
});

it('按 Esc 等同「知道了」', () => {
  const handleClose = vi.fn();
  render(<AddToHomeDialog isOpen onClose={handleClose} />);

  // jsdom 不會因 Esc 觸發 cancel，直接送出 cancel 事件（同 Dialog.test.tsx）
  screen.getByRole('dialog').dispatchEvent(new Event('cancel', { cancelable: true }));

  expect(handleClose).toHaveBeenCalledOnce();
});

it('關閉時不顯示', () => {
  render(<AddToHomeDialog isOpen={false} onClose={vi.fn()} />);

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
