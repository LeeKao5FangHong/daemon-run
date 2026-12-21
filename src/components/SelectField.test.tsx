import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SelectField } from './SelectField';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const many = Array.from({ length: 50 }, (_, i) => ({ value: `${i}`, label: `選項 ${i}` }));

async function openAt(top: number) {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    top,
    bottom: top + 52,
    left: 0,
    width: 200,
    height: 52,
  } as DOMRect);
  // 只模擬欄位的位置；不在視窗裡
  vi.spyOn(Element.prototype, 'closest').mockReturnValue(null);
  render(<SelectField label="時區" options={many} />);
  await userEvent.click(screen.getByRole('button'));
  return screen.getByRole('list');
}

describe('SelectField 展開高度', () => {
  it('下面空間較大時往下開，到畫面底部往上 16 px，清單可以捲動', async () => {
    const list = await openAt(100);

    expect(list).toHaveClass('overflow-y-auto');
    expect(list.parentElement).toHaveStyle({
      top: '100px',
      maxHeight: `${window.innerHeight - 100 - 16}px`,
    });
  });

  it('上面空間較大時往上開，最高到畫面頂端往下 16 px', async () => {
    const list = await openAt(600);

    expect(list.parentElement).toHaveClass('flex-col-reverse');
    expect(list.parentElement).toHaveStyle({
      bottom: `${window.innerHeight - 652}px`,
      maxHeight: `${652 - 16}px`,
    });
  });

  it('開著時畫面大小改變（手機鍵盤收起）會重新決定位置', async () => {
    const list = await openAt(600);
    const originalHeight = window.innerHeight;

    window.innerHeight = 1400;
    fireEvent(window, new Event('resize'));

    expect(list.parentElement).not.toHaveClass('flex-col-reverse');
    expect(list.parentElement).toHaveStyle({ top: '600px' });
    window.innerHeight = originalHeight;
  });
});
