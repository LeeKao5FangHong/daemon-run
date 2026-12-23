import { afterEach, expect, it, vi } from 'vitest';

import {
  getMasterVolume,
  getMusicVolume,
  getSfxVolume,
  isMusicEnabled,
  isSfxEnabled,
  musicGain,
  setMasterVolume,
  setMusicEnabled,
  setMusicVolume,
  setSfxEnabled,
  setSfxVolume,
  sfxGain,
  subscribeSoundPrefs,
} from './soundPrefs';

afterEach(() => {
  vi.restoreAllMocks();
  // 清掉只在這次生效的值
  setMasterVolume(50);
  setMusicVolume(50);
  setSfxVolume(50);
  localStorage.clear();
});

it('AC-SND-01 第一次使用的裝置：三條音量都是 50，背景音樂與音效都有聲音', () => {
  expect(getMasterVolume()).toBe(50);
  expect(getMusicVolume()).toBe(50);
  expect(getSfxVolume()).toBe(50);
  expect(isMusicEnabled()).toBe(true);
  expect(isSfxEnabled()).toBe(true);
});

it('AC-SND-02 三條音量各自記在這台裝置，超出 0–100 的值會被修正', () => {
  setMusicVolume(35);
  setMasterVolume(250);
  setSfxVolume(-4);

  expect(localStorage.getItem('daemon-run:music')).toBe('35');
  expect(localStorage.getItem('daemon-run:volume')).toBe('100');
  expect(localStorage.getItem('daemon-run:sfx')).toBe('0');
  expect(getMusicVolume()).toBe(35);
  expect(getSfxVolume()).toBe(0);
});

it('實際音量是主音量乘上各自的音量；任一個是 0 就沒有聲音', () => {
  setMasterVolume(50);
  setMusicVolume(40);
  setSfxVolume(100);

  expect(musicGain()).toBeCloseTo(0.2);
  expect(sfxGain()).toBeCloseTo(0.5);

  setMasterVolume(0);
  expect(isMusicEnabled()).toBe(false);
  expect(isSfxEnabled()).toBe(false);
});

it('舊版存的 on／off 讀成 50（預設）／0', () => {
  localStorage.setItem('daemon-run:music', 'off');
  localStorage.setItem('daemon-run:sfx', 'on');

  expect(getMusicVolume()).toBe(0);
  expect(isMusicEnabled()).toBe(false);
  expect(getSfxVolume()).toBe(50);
  expect(isSfxEnabled()).toBe(true);
});

it('首頁的音符按鈕：關閉把音量拉到 0，再開啟回到關閉前的音量，主音量是 0 時一起拉回', () => {
  setMusicVolume(60);

  setMusicEnabled(false);
  expect(getMusicVolume()).toBe(0);
  expect(isMusicEnabled()).toBe(false);

  setMasterVolume(0);
  setMusicEnabled(true);
  expect(getMusicVolume()).toBe(60);
  expect(getMasterVolume()).toBe(50);
  expect(isMusicEnabled()).toBe(true);

  setSfxEnabled(false);
  expect(getSfxVolume()).toBe(0);
  setSfxEnabled(true);
  expect(getSfxVolume()).toBe(50);
});

it('無法寫入 localStorage 時只在這次生效，仍通知畫面更新', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('QuotaExceededError');
  });
  const listener = vi.fn();
  const unsubscribe = subscribeSoundPrefs(listener);

  setMusicVolume(20);

  expect(getMusicVolume()).toBe(20);
  expect(listener).toHaveBeenCalledTimes(1);
  unsubscribe();
});
