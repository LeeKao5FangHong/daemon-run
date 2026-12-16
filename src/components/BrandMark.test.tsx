import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { BrandMark } from './BrandMark';

it('顯示名稱、標語與 App 圖示', () => {
  const { container } = render(<BrandMark />);

  expect(screen.getByText('daemon run')).toBeInTheDocument();
  expect(screen.getByText('MOVE. PLAY. LEVEL UP')).toBeInTheDocument();
  // 圖示是裝飾，名稱已寫在旁邊，替代文字留空
  expect(container.querySelector('img')).toHaveAttribute('alt', '');
});
