import { fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setMotion } from '@/lib/motion';

import { WelcomeMascot } from './WelcomeMascot';

const original = window.matchMedia;

beforeEach(() => {
  window.matchMedia = vi.fn(() => ({
    matches: true,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  window.matchMedia = original;
  setMotion(true);
  localStorage.clear();
});

const pupils = (container: HTMLElement) => [
  ...container.querySelectorAll<SVGElement>('circle[r="12.5"]'),
];

describe('歡迎頁角色眼睛跟著滑鼠', () => {
  it('游標在右下方時兩顆瞳孔往右下看', () => {
    const { container } = render(<WelcomeMascot />);

    fireEvent(window, new MouseEvent('pointermove', { clientX: 300, clientY: 400 }));

    // 從眼白中心往右下 7.5：(4.5, 6)，再扣掉瞳孔原本的偏移
    expect(pupils(container).map((pupil) => pupil.style.translate)).toEqual([
      '3.5px -3px',
      '5px -2px',
    ]);
  });

  it('動畫關掉時不跟', () => {
    setMotion(false);
    const { container } = render(<WelcomeMascot />);

    fireEvent(window, new MouseEvent('pointermove', { clientX: 300, clientY: 400 }));

    expect(pupils(container).some((pupil) => pupil.style.translate)).toBe(false);
  });
});
