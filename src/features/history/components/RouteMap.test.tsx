import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { RouteMap } from './RouteMap';

const ROUTE = [
  { lat: 25.03, lng: 121.56 },
  { lat: 25.04, lng: 121.57 },
];

describe('RouteMap', () => {
  beforeEach(() => {
    // jsdom 沒有版面，Leaflet 需要容器有大小才會載入圖磚
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(176);
  });
  afterEach(() => vi.restoreAllMocks());

  it('圖磚都載入失敗時，在框中間顯示警示圖示與「載入失敗」', async () => {
    const { container } = render(<RouteMap route={ROUTE} />);
    expect(screen.queryByText(zhTW.detail.routeMapFailed)).not.toBeInTheDocument();

    await waitFor(() =>
      expect(container.querySelectorAll('img.leaflet-tile').length).toBeGreaterThan(0),
    );
    act(() => {
      container
        .querySelectorAll('img.leaflet-tile')
        .forEach((tile) => tile.dispatchEvent(new Event('error')));
    });

    expect(await screen.findByText(zhTW.detail.routeMapFailed)).toBeInTheDocument();
    expect(screen.getByRole('alert').querySelector('svg')).toBeInTheDocument();
  });

  it('有圖磚載入成功時，不顯示載入失敗', async () => {
    const { container } = render(<RouteMap route={ROUTE} />);
    await waitFor(() =>
      expect(container.querySelectorAll('img.leaflet-tile').length).toBeGreaterThan(0),
    );
    act(() => {
      container
        .querySelectorAll('img.leaflet-tile')
        .forEach((tile) => tile.dispatchEvent(new Event('load')));
    });
    expect(screen.queryByText(zhTW.detail.routeMapFailed)).not.toBeInTheDocument();
  });
});
