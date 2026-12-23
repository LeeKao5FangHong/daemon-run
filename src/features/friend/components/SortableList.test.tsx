import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { moveItem } from '../rules';
import { SortableList } from './SortableList';

// jsdom 沒有版面：用「第幾個子元素 × 50」當作 offsetTop，相鄰兩列間距 50
const STEP = 50;

function Demo() {
  const [items, setItems] = useState(['A', 'B', 'C', 'D']);
  return (
    <SortableList
      label="清單"
      items={items}
      getKey={(item) => item}
      handleLabel={(item) => `拖曳${item}`}
      onMove={(from, to) => setItems((current) => moveItem(current, from, to))}
      renderItem={(item, _, { handle }) => (
        <div>
          {handle}
          <span>{item}</span>
        </div>
      )}
    />
  );
}

const order = () => screen.getAllByRole('listitem').map((node) => node.textContent);

beforeEach(() => {
  vi.useFakeTimers();
  Object.defineProperty(HTMLElement.prototype, 'offsetTop', {
    configurable: true,
    get() {
      const parent = (this as HTMLElement).parentElement;
      return parent ? Array.from(parent.children).indexOf(this as HTMLElement) * STEP : 0;
    },
  });
  HTMLElement.prototype.setPointerCapture = vi.fn();
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  // @ts-expect-error 還原測試用的假 offsetTop
  delete HTMLElement.prototype.offsetTop;
});

describe('SortableList 拖曳（FR-FRND-18）', () => {
  it('把 A 往下拖過兩列，放開後順序真的改變', () => {
    render(<Demo />);
    const handle = screen.getByRole('button', { name: '拖曳A' });
    fireEvent.pointerDown(handle, { clientY: 0, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 110, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: 110, pointerId: 1 });
    act(() => void vi.advanceTimersByTime(300));
    expect(order()).toEqual(['B', 'C', 'A', 'D']);
  });

  it('把 D 往上拖一列', () => {
    render(<Demo />);
    const handle = screen.getByRole('button', { name: '拖曳D' });
    fireEvent.pointerDown(handle, { clientY: 150, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 95, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: 95, pointerId: 1 });
    act(() => void vi.advanceTimersByTime(300));
    expect(order()).toEqual(['A', 'B', 'D', 'C']);
  });

  it('沒拖過一半就放開，順序不變', () => {
    render(<Demo />);
    const handle = screen.getByRole('button', { name: '拖曳B' });
    fireEvent.pointerDown(handle, { clientY: 50, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 70, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: 70, pointerId: 1 });
    act(() => void vi.advanceTimersByTime(300));
    expect(order()).toEqual(['A', 'B', 'C', 'D']);
  });
});
