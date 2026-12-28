import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Mascot, mascotMarkup } from './Mascot';
import { DEFAULT_MASCOT_COLOR, DEFAULT_MASCOT_LOOK, RAINBOW_COLOR } from './mascotLook';
import { motionPose } from './motionPose';

const art = { front: '<g id="part-front"/>', back: '<g id="part-back"/>' };

describe('Mascot', () => {
  it('AC-CHAR-02：沒有造型資料時用預設外觀，不佩戴配件', () => {
    const svg = mascotMarkup('stand', DEFAULT_MASCOT_LOOK);
    expect(svg).toContain(DEFAULT_MASCOT_COLOR);
    expect(svg).not.toContain('part-front');
  });

  it('AC-CHAR-09：換顏色後整隻吉祥物改用新顏色', () => {
    const svg = mascotMarkup('stand', { ...DEFAULT_MASCOT_LOOK, colorHex: '#BFE3FC' });
    expect(svg).toContain('#BFE3FC');
    expect(svg).not.toContain(DEFAULT_MASCOT_COLOR);
  });

  it('AC-CHAR-11：配件放在跟著身體上下動的群組裡，前後層各一', () => {
    const svg = mascotMarkup('stand', {
      ...DEFAULT_MASCOT_LOOK,
      hat: { id: 'x', art: { stand: art } },
    });
    const bob = svg.indexOf('mascot-bob');
    expect(bob).toBeGreaterThan(-1);
    expect(svg.indexOf('part-back')).toBeGreaterThan(bob);
    expect(svg.indexOf('part-front')).toBeGreaterThan(bob);
    expect(svg.indexOf('part-front')).toBeGreaterThan(svg.indexOf('part-back'));
  });

  it('AC-CHAR-10：沒有該姿勢配件圖的姿勢只換顏色', () => {
    const look = {
      ...DEFAULT_MASCOT_LOOK,
      colorHex: '#FFD1DC',
      hat: { id: 'x', art: { stand: art } },
    };
    const svg = mascotMarkup('cry', look);
    expect(svg).toContain('#FFD1DC');
    expect(svg).not.toContain('part-front');
  });

  it('AC-CHAR-09：大頭貼換色並戴上配件，前後層各在頭的前後', () => {
    const svg = mascotMarkup('avatar', {
      colorHex: '#BFE3FC',
      hat: { id: 'x', art: { stand: art } },
    });
    expect(svg).toContain('#BFE3FC');
    const head = svg.indexOf('<circle');
    expect(svg.indexOf('part-back')).toBeLessThan(head);
    expect(svg.indexOf('part-front')).toBeGreaterThan(head);
  });

  it('頭像專用的面飾（運動眼鏡）不旋轉；借站姿圖的面飾仍跟著眼睛微轉', () => {
    const mark = '<g id="part-front"/>';
    const own = mascotMarkup('avatar', {
      colorHex: '#BFE3FC',
      face: { id: 'x', art: { stand: { front: mark }, avatar: { front: mark } } },
    });
    const borrowed = mascotMarkup('avatar', {
      colorHex: '#BFE3FC',
      face: { id: 'y', art: { stand: { front: mark } } },
    });
    expect(own).not.toContain('rotate(-2.5)');
    expect(borrowed).toContain('rotate(-2.5)');
  });

  it('AC-CHAR-09：元件把造型寫在資料屬性上', () => {
    render(<Mascot look={{ ...DEFAULT_MASCOT_LOOK, colorHex: '#FFEFA3' }} />);
    expect(screen.getByTestId('mascot')).toHaveAttribute('data-color', '#FFEFA3');
  });
});

describe('Mascot 配件的漸層與裁切', () => {
  it('AC-CHAR-09：同一頁多隻穿同一件時，各自指到自己身上的漸層', () => {
    const front = '<linearGradient id="acc-x-0"/><path fill="url(#acc-x-0)"/>';
    const look = { ...DEFAULT_MASCOT_LOOK, hat: { id: 'x', art: { stand: { front } } } };
    const { container } = render(
      <>
        <Mascot look={look} />
        <Mascot look={look} />
      </>,
    );
    const gradients = [...container.querySelectorAll('[id^="acc-x-0"]')];
    expect(new Set(gradients.map((node) => node.id)).size).toBe(2);
    for (const gradient of gradients) {
      expect(gradient.parentElement?.querySelector(`[fill="url(#${gradient.id})"]`)).not.toBeNull();
    }
  });
});

describe('Mascot 動畫', () => {
  it('AC-CHAR-11：不要動畫時不加動畫 class，配件仍畫在同一層、位置固定', () => {
    const look = { ...DEFAULT_MASCOT_LOOK, hat: { id: 'x', art: { stand: art } } };
    const { rerender } = render(<Mascot look={look} />);
    expect(screen.getByTestId('mascot')).toHaveClass('home-mascot');
    rerender(<Mascot look={look} isAnimated={false} />);
    const mascot = screen.getByTestId('mascot');
    expect(mascot).not.toHaveClass('home-mascot');
    const bob = mascot.querySelector('.mascot-bob');
    expect(bob?.querySelector('#part-front')).not.toBeNull();
    expect(bob?.querySelector('#part-back')).not.toBeNull();
  });
});

it('彩虹色：站姿與側面行進都填漸層，每隻的漸層 id 各自唯一', () => {
  const look = { colorHex: RAINBOW_COLOR };
  const { container } = render(
    <>
      <Mascot look={look} />
      <Mascot look={look} />
    </>,
  );
  const ids = [...container.querySelectorAll('linearGradient[id^="acc-rainbow"]')].map(
    (node) => node.id,
  );
  expect(new Set(ids).size).toBe(2);
  for (const id of ids) expect(container.innerHTML).toContain(`url(#${id})`);
  expect(motionPose('run', 0, 'move', RAINBOW_COLOR)).toContain('id="acc-rainbow"');
});
