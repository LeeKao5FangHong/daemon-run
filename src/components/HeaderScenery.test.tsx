import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { HeaderScenery } from './HeaderScenery';

// 第一朵雲在 300–1500 ms 內出現，其後每 0.8–2.5 秒一朵
const FIRST_CLOUD_MS = 1500;
const NEXT_CLOUD_MS = 2500;

describe('HeaderScenery（手機頁首的山與雲）', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('一開始沒有雲，過一會兒才隨機出現', () => {
    render(<HeaderScenery />);
    expect(screen.queryByTestId('cloud')).not.toBeInTheDocument();

    // 只前進到第一朵：等滿 1500 ms 時，第二朵（最早 1100 ms）可能已經出現
    act(() => {
      vi.advanceTimersToNextTimer();
    });
    expect(screen.getAllByTestId('cloud')).toHaveLength(1);
  });

  it('同時最多 5 朵雲，各在不同高度不重疊', () => {
    render(<HeaderScenery />);
    act(() => {
      vi.advanceTimersByTime(FIRST_CLOUD_MS + NEXT_CLOUD_MS * 6);
    });
    const clouds = screen.getAllByTestId('cloud');
    expect(clouds).toHaveLength(5);
    expect(new Set(clouds.map((cloud) => cloud.style.top)).size).toBe(5);
  });

  it('雲是白色線條，減少動態效果時不顯示', () => {
    render(<HeaderScenery />);
    act(() => {
      vi.advanceTimersToNextTimer();
    });
    const cloud = screen.getByTestId('cloud');

    expect(cloud).toHaveClass('bg-white', 'rounded-full', 'motion-reduce:hidden');
    expect(cloud.style.height).toBe('16px');
    expect(cloud.style.getPropertyValue('--cloud-opacity')).toBe('0.3');
  });

  it('雲的長度有長有短', () => {
    const random = vi.spyOn(Math, 'random');
    render(<HeaderScenery />);

    random.mockReturnValue(0);
    act(() => {
      vi.advanceTimersToNextTimer();
    });
    random.mockReturnValue(0.99);
    act(() => {
      vi.advanceTimersToNextTimer();
    });

    const [short, long] = screen
      .getAllByTestId('cloud')
      .map((cloud) => parseFloat(cloud.style.width))
      .toSorted((a, b) => a - b);
    expect(short).toBeLessThan(60);
    expect(long).toBeGreaterThan(200);
  });

  it('雲可能在山的前面，也可能在山的後面', () => {
    const random = vi.spyOn(Math, 'random');
    render(<HeaderScenery />);

    random.mockReturnValue(0.1); // 前面
    act(() => {
      vi.advanceTimersToNextTimer();
    });
    random.mockReturnValue(0.9); // 後面
    act(() => {
      vi.advanceTimersToNextTimer();
    });

    const mountain = screen.getByTestId('mountain');
    // 後面的雲排在山圖之前，前面的雲排在山圖之後
    const clouds = screen.getAllByTestId('cloud');
    const isAfterMountain = (cloud: HTMLElement) =>
      Boolean(mountain.compareDocumentPosition(cloud) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(clouds.filter(isAfterMountain)).toHaveLength(1);
    expect(clouds.filter((cloud) => !isAfterMountain(cloud))).toHaveLength(1);
  });
});
