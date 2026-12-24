import { afterEach, describe, expect, it, vi } from 'vitest';

import { addBackHandler } from '@/lib/backHandlers';
import { setLeaveGuard } from '@/lib/leaveGuard';

import { closeTopDialog, handleAndroidBack } from './androidBackButton';

const minimizeApp = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock('@capacitor/app', () => ({ App: { minimizeApp, addListener: vi.fn() } }));

afterEach(() => {
  document.body.innerHTML = '';
  minimizeApp.mockClear();
});

function openDialog({ isPageSheet = false } = {}) {
  const dialog = document.createElement('dialog');
  if (isPageSheet) dialog.setAttribute('data-page-sheet', '');
  dialog.setAttribute('open', '');
  document.body.append(dialog);
  return dialog;
}

const context = (overrides: Partial<Parameters<typeof handleAndroidBack>[0]> = {}) => ({
  canGoBack: true,
  pathname: '/history',
  goBack: vi.fn(),
  ...overrides,
});

describe('Android 返回鍵（#238）', () => {
  it('有開著的視窗時只關最上層的那個（和按 Esc 一樣送出 cancel），不換頁', () => {
    const below = openDialog();
    const top = openDialog();
    const onCancel = vi.fn((event: Event) => event.preventDefault());
    top.addEventListener('cancel', onCancel);
    const back = context();

    handleAndroidBack(back);

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(below.open).toBe(true);
    expect(back.goBack).not.toHaveBeenCalled();
  });

  it('當作頁面的面板排在模態視窗之後；沒有處理 cancel 的視窗直接關閉', () => {
    openDialog();
    const sheet = openDialog({ isPageSheet: true });
    const sheetCancel = vi.fn();
    sheet.addEventListener('cancel', sheetCancel);

    expect(closeTopDialog()).toBe(true);
    expect(sheetCancel).not.toHaveBeenCalled();
    expect(document.querySelectorAll('dialog[open]')).toHaveLength(1);

    expect(closeTopDialog()).toBe(true);
    expect(sheetCancel).toHaveBeenCalledTimes(1);
    expect(closeTopDialog()).toBe(false);
  });

  it('頁面登記的處理優先，後登記的先問（例如紀錄中退到背景）', () => {
    const outer = vi.fn(() => true);
    const inner = vi.fn(() => true);
    const removeOuter = addBackHandler(outer);
    const removeInner = addBackHandler(inner);
    const back = context();

    handleAndroidBack(back);

    expect(inner).toHaveBeenCalled();
    expect(outer).not.toHaveBeenCalled();
    expect(back.goBack).not.toHaveBeenCalled();
    removeInner();
    removeOuter();
  });

  it('有未儲存的內容時交給頁面提示，不換頁', () => {
    const guard = vi.fn(() => true);
    const remove = setLeaveGuard(guard);
    const back = context();

    handleAndroidBack(back);

    expect(guard).toHaveBeenCalled();
    expect(back.goBack).not.toHaveBeenCalled();
    remove();
  });

  it('首頁、入口頁或沒有上一頁時退到背景，不關閉 App', () => {
    for (const back of [
      context({ pathname: '/' }),
      context({ pathname: '/welcome' }),
      context({ canGoBack: false }),
    ]) {
      handleAndroidBack(back);
      expect(back.goBack).not.toHaveBeenCalled();
    }
    expect(minimizeApp).toHaveBeenCalledTimes(3);
  });

  it('其他頁面回上一頁', () => {
    const back = context();

    handleAndroidBack(back);

    expect(back.goBack).toHaveBeenCalledTimes(1);
    expect(minimizeApp).not.toHaveBeenCalled();
  });
});
