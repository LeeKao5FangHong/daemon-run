import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { setDark } from '@/lib/theme';

import { PeriodScenery } from './PeriodScenery';

const restore = vi.hoisted(() => vi.fn());
const overrideStatusBar = vi.hoisted(() => vi.fn(() => restore));
vi.mock('@/lib/systemBars', () => ({ overrideStatusBar, setSystemBarColors: vi.fn() }));

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});

describe('PeriodScenery', () => {
  it('整頁背景：Android App 的狀態列跟著時段天空最上緣，換時段與離開頁面時還原', () => {
    const { rerender, unmount } = render(
      <PeriodScenery period="dusk" activityType="run" isBushStill isPageBackground />,
    );
    expect(overrideStatusBar).toHaveBeenLastCalledWith('#f07f24', true);

    rerender(<PeriodScenery period="day" activityType="run" isBushStill isPageBackground />);
    expect(restore).toHaveBeenCalledTimes(1);
    expect(overrideStatusBar).toHaveBeenLastCalledWith('#75c4e9', false);

    unmount();
    expect(restore).toHaveBeenCalledTimes(2);
  });

  it('深色模式不分時段用夜晚的天空，狀態列也用夜晚的顏色', () => {
    setDark(true);
    render(<PeriodScenery period="day" activityType="walk" isBushStill isPageBackground />);

    expect(overrideStatusBar).toHaveBeenLastCalledWith('#724c92', true);
  });

  it('放在卡片裡（角色頁）時不改狀態列', () => {
    render(<PeriodScenery period="night" activityType="walk" isBushStill />);

    expect(overrideStatusBar).not.toHaveBeenCalled();
  });
});
