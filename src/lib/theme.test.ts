import { afterEach, describe, expect, it, vi } from 'vitest';

import { applyStoredTheme, isDark, setDark } from './theme';

const setSystemBarColors = vi.hoisted(() => vi.fn());
vi.mock('./systemBars', () => ({ setSystemBarColors }));

function mockColorScheme(isSystemDark: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      matches: isSystemDark,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  setSystemBarColors.mockClear();
});

describe('Android App 的系統列底色', () => {
  it('狀態列用天空最上緣的顏色，跟著白天、夜間背景切換', () => {
    mockColorScheme(false);
    applyStoredTheme();
    expect(setSystemBarColors).toHaveBeenLastCalledWith('#75c4e9', '#ffffff', false);

    setDark(true);
    expect(setSystemBarColors).toHaveBeenLastCalledWith('#724c92', '#12355d', true);
  });
});

describe('夜間背景偏好', () => {
  it('沒選過時跟著系統外觀', () => {
    mockColorScheme(true);
    applyStoredTheme();
    expect(isDark()).toBe(true);
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('選過就以選擇為準，並存在這個瀏覽器，下次啟動仍套用', () => {
    mockColorScheme(true);
    setDark(false);
    expect(document.documentElement.dataset.theme).toBe('light');

    // 模擬下次開啟：重新套用儲存的選擇
    delete document.documentElement.dataset.theme;
    applyStoredTheme();
    expect(isDark()).toBe(false);
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('系統淺色時可以手動開啟', () => {
    mockColorScheme(false);
    setDark(true);
    expect(isDark()).toBe(true);
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
