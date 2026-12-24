import { afterEach, describe, expect, it, vi } from 'vitest';

import { overrideStatusBar, setSystemBarColors } from './systemBars';

const platform = vi.hoisted(() => ({ isAndroid: true }));
vi.mock('./platform', () => ({
  isAndroidApp: () => platform.isAndroid,
  hasNativePlugin: () => true,
}));

const plugin = vi.hoisted(() => ({ set: vi.fn(async () => undefined) }));
vi.mock('@capacitor/core', () => ({ registerPlugin: () => plugin }));

afterEach(() => {
  platform.isAndroid = true;
  vi.clearAllMocks();
});

describe('systemBars', () => {
  it('全站的顏色同時設定狀態列與手勢列，深色時兩邊的圖示都改淺色', () => {
    setSystemBarColors('#724c92', '#12355d', true);

    expect(plugin.set).toHaveBeenLastCalledWith({
      top: '#724c92',
      bottom: '#12355d',
      isTopDark: true,
      isBottomDark: true,
    });
  });

  it('頁面蓋過狀態列時只改上面，離開頁面後還原；全站顏色改變時仍保留頁面的狀態列', () => {
    setSystemBarColors('#75c4e9', '#ffffff', false);
    const restore = overrideStatusBar('#f07f24', true);

    expect(plugin.set).toHaveBeenLastCalledWith({
      top: '#f07f24',
      bottom: '#ffffff',
      isTopDark: true,
      isBottomDark: false,
    });

    setSystemBarColors('#724c92', '#12355d', true);
    expect(plugin.set).toHaveBeenLastCalledWith(expect.objectContaining({ top: '#f07f24' }));

    restore();
    expect(plugin.set).toHaveBeenLastCalledWith({
      top: '#724c92',
      bottom: '#12355d',
      isTopDark: true,
      isBottomDark: true,
    });
  });

  it('舊頁面的還原不會清掉新頁面蓋過的顏色', () => {
    setSystemBarColors('#75c4e9', '#ffffff', false);
    const restoreOld = overrideStatusBar('#f07f24', true);
    overrideStatusBar('#724c92', true);

    restoreOld();

    expect(plugin.set).toHaveBeenLastCalledWith(expect.objectContaining({ top: '#724c92' }));
  });

  it('不是 Android App 時不呼叫原生', () => {
    platform.isAndroid = false;

    setSystemBarColors('#75c4e9', '#ffffff', false);
    overrideStatusBar('#f07f24', true)();

    expect(plugin.set).not.toHaveBeenCalled();
  });
});
