import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_MASCOT_LOOK, MascotLookContext } from './mascotLook';
import { MascotMotion } from './MascotMotion';

const markup = () => screen.getByTestId('mascot-motion').innerHTML;
// 兩個車輪的外框與輻條
const wheels = () =>
  markup().match(/<circle [^>]*r="19"[^>]*>(<\/circle>)?(<path [^>]*>(<\/path>)?){3}/g);
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('MascotMotion', () => {
  it.each(['walk', 'run', 'ride'] as const)('%s 會隨時間換姿勢', (type) => {
    render(<MascotMotion type={type} state="move" />);
    const before = markup();

    advance(250);
    expect(markup()).not.toBe(before);
  });

  it.each(['walk', 'run', 'ride'] as const)('%s 的運動、休息、喘氣是三種姿勢', (type) => {
    const { rerender } = render(<MascotMotion type={type} state="move" />);
    const moving = markup();

    rerender(<MascotMotion type={type} state="rest" />);
    const resting = markup();
    rerender(<MascotMotion type={type} state="pant" />);
    expect(new Set([moving, resting, markup()]).size).toBe(3);
    // 只有喘氣時有汗滴
    expect(resting).not.toContain('#9AD7F5');
    expect(markup()).toContain('#9AD7F5');
  });

  it.each(['rest', 'pant'] as const)('自行車 %s 時輪子不轉', (state) => {
    render(<MascotMotion type="ride" state={state} />);
    const before = wheels();

    advance(500);
    expect(wheels()).toEqual(before);
  });

  it.each(['move', 'rest', 'pant'] as const)(
    'AC-CHAR-09：運動畫面（%s）戴著目前的配件，前後層各在身體前後',
    (state) => {
      const look = {
        ...DEFAULT_MASCOT_LOOK,
        hat: { id: 'x', art: { stand: { front: '<g id="part-front"/>' } } },
        accessory: {
          id: 'y',
          art: { stand: { front: '<g id="part-neck"/>', back: '<g id="part-back"/>' } },
        },
      };
      render(
        <MascotLookContext value={look}>
          <MascotMotion type="walk" state={state} />
        </MascotLookContext>,
      );
      const html = screen.getByTestId('mascot-motion').innerHTML;
      const circle = html.indexOf('r="39"');
      expect(html.indexOf('part-back')).toBeLessThan(circle);
      expect(html.indexOf('part-front')).toBeGreaterThan(circle);
      expect(html.indexOf('part-neck')).toBeGreaterThan(html.indexOf('part-front'));
    },
  );
});
