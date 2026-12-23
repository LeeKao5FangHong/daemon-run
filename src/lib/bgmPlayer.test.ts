import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { flushAudio, installFakeAudio, setPageHidden, uninstallFakeAudio } from '@/test/fakeAudio';

import { muteBgm, resetBgm, setBgm, syncBgm } from './bgmPlayer';
import { setMasterVolume, setMusicEnabled, setMusicVolume } from './soundPrefs';

beforeEach(() => {
  vi.useFakeTimers();
  setMusicEnabled(true);
  document.addEventListener('visibilitychange', syncBgm);
});

afterEach(() => {
  document.removeEventListener('visibilitychange', syncBgm);
  setPageHidden(false);
  resetBgm();
  uninstallFakeAudio();
  localStorage.clear();
  vi.useRealTimers();
});

it('AC-SND-04 背景音樂關閉時沒有音樂，也沒有下載音樂檔', async () => {
  setMusicEnabled(false);
  const audio = installFakeAudio();

  setBgm('login');
  await flushAudio();
  setBgm('workout');
  await flushAudio();

  expect(audio.sources).toHaveLength(0);
  expect(audio.requests).toHaveLength(0);
});

it('AC-SND-05 暫停時音樂停止，繼續後從停止的地方接續', async () => {
  const audio = installFakeAudio();
  setBgm('workout');
  await flushAudio();
  expect(audio.sources).toEqual([
    { url: '/sounds/02-workout.m4a', offsetSec: 0, isLooping: true, isStopped: false },
  ]);

  // 30 秒一輪，播了 42 秒停在第二輪的 12 秒
  audio.now = 42;
  setBgm('workout', { isPaused: true });
  await flushAudio();
  expect(audio.isPlaying('workout')).toBe(false);

  audio.now = 100;
  setBgm('workout');
  await flushAudio();
  expect(audio.sources.at(-1)).toMatchObject({ offsetSec: 12, isStopped: false });
});

it('AC-SND-07 切到背景時停止，回來後接續；運動暫停中回來仍維持暫停', async () => {
  const audio = installFakeAudio();
  setBgm('workout');
  await flushAudio();

  audio.now = 5;
  setPageHidden(true);
  expect(audio.isPlaying('workout')).toBe(false);
  audio.now = 60;
  setPageHidden(false);
  expect(audio.sources.at(-1)).toMatchObject({ offsetSec: 5, isStopped: false });

  setBgm('workout', { isPaused: true });
  await flushAudio();
  setPageHidden(true);
  setPageHidden(false);
  expect(audio.isPlaying('workout')).toBe(false);
});

it('FR-SND-05 離開畫面時以 1 秒淡出，下次從頭開始', async () => {
  const audio = installFakeAudio();
  setBgm('login');
  await flushAudio();

  audio.now = 8;
  setBgm(null);
  await flushAudio();
  expect(audio.gains[0]?.ramps).toEqual([[0, 9]]);
  expect(audio.isPlaying('login')).toBe(true);
  vi.advanceTimersByTime(1000);
  expect(audio.isPlaying('login')).toBe(false);

  setBgm('login');
  await flushAudio();
  expect(audio.sources.at(-1)).toMatchObject({ offsetSec: 0, isStopped: false });
});

it('淡出途中回到同一首時取消淡出並接續', async () => {
  const audio = installFakeAudio();
  setBgm('login');
  await flushAudio();

  setBgm(null);
  await flushAudio();
  vi.advanceTimersByTime(500);
  setBgm('login');
  await flushAudio();
  vi.advanceTimersByTime(1000);

  expect(audio.gains[0]?.ramps).toEqual([]);
  expect(audio.sources).toHaveLength(1);
  expect(audio.isPlaying('login')).toBe(true);
});

it('FR-SND-01 關閉開關後立即停止', async () => {
  const audio = installFakeAudio();
  setBgm('login');
  await flushAudio();

  setMusicEnabled(false);
  syncBgm();

  expect(audio.isPlaying('login')).toBe(false);
});

it('載入完成前就離開時不播放', async () => {
  const audio = installFakeAudio();
  setBgm('login');
  await Promise.resolve();
  setBgm(null);
  await flushAudio();

  expect(audio.sources).toHaveLength(0);
});

it('NFR-SND-03 音樂檔載入失敗時不拋出例外', async () => {
  const audio = installFakeAudio({ isMissing: true });
  setBgm('login');
  await flushAudio();

  expect(audio.sources).toHaveLength(0);
});

it('NFR-SND-05 音量拉滿時，背景音樂的音量約為音效的 1/3，淡出也從這個音量開始', async () => {
  setMasterVolume(100);
  setMusicVolume(100);
  const audio = installFakeAudio();
  setBgm('login');
  await flushAudio();
  expect(audio.gains[0]?.value).toBe(0.35);

  setBgm(null);
  await flushAudio();
  expect(audio.gains[0]?.value).toBe(0.35);
  expect(audio.gains[0]?.ramps).toEqual([[0, 1]]);
});

it('音量依主音量乘上背景音樂音量（預設都是 50），拉動時正在播的音樂立即跟著變', async () => {
  const audio = installFakeAudio();
  setBgm('login');
  await flushAudio();
  expect(audio.gains[0]?.value).toBeCloseTo(0.35 * 0.5 * 0.5);

  setMusicVolume(100);
  syncBgm();
  expect(audio.gains[0]?.value).toBeCloseTo(0.35 * 0.5);

  setMasterVolume(100);
  syncBgm();
  expect(audio.gains[0]?.value).toBeCloseTo(0.35);
});

it('FR-SND-11 獲得動畫顯示時音樂暫停，全部關閉後從暫停的地方接續', async () => {
  const audio = installFakeAudio();
  setBgm('shop');
  await flushAudio();
  expect(audio.isPlaying('shop')).toBe(true);

  audio.now = 10;
  const closeFirst = muteBgm();
  const closeSecond = muteBgm();
  expect(audio.isPlaying('shop')).toBe(false);

  audio.now = 30;
  closeFirst();
  closeFirst();
  expect(audio.isPlaying('shop')).toBe(false);

  closeSecond();
  expect(audio.sources.at(-1)).toMatchObject({ url: '/sounds/03-shop.m4a', offsetSec: 10 });
  expect(audio.isPlaying('shop')).toBe(true);
});
