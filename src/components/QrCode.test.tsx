import { render, screen } from '@testing-library/react';
import jsQR from 'jsqr';
import { describe, expect, it } from 'vitest';

import { buildQr, QrCode } from './QrCode';

const LINK = 'https://app.test/friends/add?uid=RUNNER88';

describe('QrCode', () => {
  it('畫出有說明文字的 SVG 圖', () => {
    render(<QrCode value={LINK} label="我的好友 QR code" />);
    const svg = screen.getByRole('img', { name: '我的好友 QR code' });
    expect(svg.querySelector('path')?.getAttribute('d')).toMatch(/^M\d+ \d+h1v1h-1z/);
  });

  // 把格子放大成圖片（中間要放圖的地方留白）後交給掃描器
  function decode(hasLogo: boolean) {
    const { size, isDark } = buildQr(LINK, hasLogo);
    const scale = 4;
    const border = 2;
    const width = (size + border * 2) * scale;
    const pixels = new Uint8ClampedArray(width * width * 4).fill(255);
    for (let y = 0; y < width; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const col = Math.floor(x / scale) - border;
        const row = Math.floor(y / scale) - border;
        if (col >= 0 && row >= 0 && col < size && row < size && isDark(row, col)) {
          const at = (y * width + x) * 4;
          pixels[at] = pixels[at + 1] = pixels[at + 2] = 0;
        }
      }
    }
    return jsQR(pixels, width, width)?.data;
  }

  it('同樣的格子放大成圖片後，掃描器讀得回原本的連結', () => {
    expect(decode(false)).toBe(LINK);
  });

  it('中間放 App 圖示：圖示置中、不超過邊長四分之一，遮掉中間的格子後掃描器仍讀得回連結', () => {
    render(<QrCode value={LINK} label="我的好友 QR code" logoSrc="/favicon.svg" />);
    const svg = screen.getByRole('img', { name: '我的好友 QR code' });
    const image = svg.querySelector('image');
    expect(image?.getAttribute('href')).toBe('/favicon.svg');
    const { size, logo } = buildQr(LINK, true);
    expect(logo!.size / size).toBeLessThanOrEqual(0.25);
    // 圖的左右、上下留白相同＝置中
    expect(logo!.x).toBe(size - logo!.x - logo!.size);
    expect(decode(true)).toBe(LINK);
  });

  it('沒有圖示時不畫圖，也不提高容錯', () => {
    render(<QrCode value={LINK} label="我的好友 QR code" />);
    expect(screen.getByRole('img').querySelector('image')).toBeNull();
    expect(buildQr(LINK, false).logo).toBeUndefined();
  });
});
