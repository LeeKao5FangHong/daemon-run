import { render, screen } from '@testing-library/react';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { describe, expect, it } from 'vitest';

import { QrCode } from './QrCode';

const LINK = 'https://app.test/friends/add?uid=RUNNER88';

describe('QrCode', () => {
  it('畫出有說明文字的 SVG 圖', () => {
    render(<QrCode value={LINK} label="我的好友 QR code" />);
    const svg = screen.getByRole('img', { name: '我的好友 QR code' });
    expect(svg.querySelector('path')?.getAttribute('d')).toMatch(/^M\d+ \d+h1v1h-1z/);
  });

  it('同樣的格子放大成圖片後，掃描器讀得回原本的連結', () => {
    const { modules } = QRCode.create(LINK, { errorCorrectionLevel: 'M' });
    const scale = 4;
    const border = 2;
    const width = (modules.size + border * 2) * scale;
    const pixels = new Uint8ClampedArray(width * width * 4).fill(255);
    for (let y = 0; y < width; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const col = Math.floor(x / scale) - border;
        const row = Math.floor(y / scale) - border;
        if (
          col >= 0 &&
          row >= 0 &&
          col < modules.size &&
          row < modules.size &&
          modules.get(row, col)
        ) {
          const at = (y * width + x) * 4;
          pixels[at] = pixels[at + 1] = pixels[at + 2] = 0;
        }
      }
    }
    expect(jsQR(pixels, width, width)?.data).toBe(LINK);
  });
});
