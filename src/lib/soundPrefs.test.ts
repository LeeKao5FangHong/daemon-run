import { afterEach, expect, it, vi } from 'vitest';

import {
  isMusicEnabled,
  isSfxEnabled,
  setMusicEnabled,
  setSfxEnabled,
  subscribeSoundPrefs,
} from './soundPrefs';

afterEach(() => {
  vi.restoreAllMocks();
  // 清掉只在這次生效的值
  setMusicEnabled(false);
  setSfxEnabled(true);
  localStorage.clear();
});

it('AC-SND-01 第一次使用的裝置：背景音樂關閉、音效開啟', () => {
  expect(isMusicEnabled()).toBe(false);
  expect(isSfxEnabled()).toBe(true);
});

it('AC-SND-02 兩個開關各自記在這台裝置', () => {
  setMusicEnabled(true);

  expect(localStorage.getItem('daemon-run:music')).toBe('on');
  expect(isMusicEnabled()).toBe(true);
  expect(isSfxEnabled()).toBe(true);
});

it('無法寫入 localStorage 時只在這次生效，仍通知畫面更新', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('QuotaExceededError');
  });
  const listener = vi.fn();
  const unsubscribe = subscribeSoundPrefs(listener);

  setMusicEnabled(true);

  expect(isMusicEnabled()).toBe(true);
  expect(listener).toHaveBeenCalledTimes(1);
  unsubscribe();
});
