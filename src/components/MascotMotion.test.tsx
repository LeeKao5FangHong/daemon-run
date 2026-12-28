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
  it.each(
    (['walk', 'run', 'ride'] as const).flatMap((type) =>
      (['move', 'rest', 'pant'] as const).map((state) => [type, state] as const),
    ),
  )('%s %s：穿著襪子時兩條腿各綁一隻襪子單品圖，沒穿就沒有', (type, state) => {
    const worn = {
      ...DEFAULT_MASCOT_LOOK,
      sock: {
        id: 'red-stripe-socks',
        art: {},
        legSock: '<g id="leg-sock"/>',
        legSockRide: '<g id="leg-sock"/>',
      },
    };
    const { unmount } = render(
      <MascotLookContext value={worn}>
        <MascotMotion type={type} state={state} />
      </MascotLookContext>,
    );
    // 健走、跑步每隻襪子畫兩份（轉動的襪管、不轉的襪腳）或三份（小腿比襪管短時襪口另外接上去）；
    // 騎車是整隻襪子綁在腿上，一份或兩份
    const drawn = markup().match(/id="leg-sock"/g)?.length ?? 0;
    expect(drawn).toBeGreaterThanOrEqual(3);
    expect(drawn).toBeLessThanOrEqual(6);
    unmount();

    render(<MascotMotion type={type} state={state} />);
    expect(markup()).not.toContain('leg-sock');
  });

  it('襪子跟著腿擺動：兩條腿的襪子角度隨時間改變', () => {
    const worn = {
      ...DEFAULT_MASCOT_LOOK,
      sock: {
        id: 'red-stripe-socks',
        art: {},
        legSock: '<g id="leg-sock"/>',
        legSockRide: '<g id="leg-sock"/>',
      },
    };
    render(
      <MascotLookContext value={worn}>
        <MascotMotion type="run" state="move" />
      </MascotLookContext>,
    );
    const placements = () => markup().match(/<g transform="translate[^"]*rotate[^"]*"/g);
    const before = placements();
    advance(150);
    expect(placements()).not.toEqual(before);
  });

  it('沒有襪子單品圖的襪子（缺圖）在運動畫面不畫（FR-CHAR-10）', () => {
    const look = { ...DEFAULT_MASCOT_LOOK, sock: { id: 'unknown-socks', art: {} } };
    render(
      <MascotLookContext value={look}>
        <MascotMotion type="walk" state="move" />
      </MascotLookContext>,
    );
    // 腿照舊畫自己的腳掌（每條腿外框與內色各一筆），沒有襪子
    expect(markup().match(/h-7/g)).toHaveLength(4);
  });
});
