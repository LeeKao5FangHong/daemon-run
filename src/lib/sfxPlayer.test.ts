import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { flushAudio, installFakeAudio, uninstallFakeAudio } from '@/test/fakeAudio';

import { playSfx, preloadSfx, stopSfx } from './sfxPlayer';
import { setSfxEnabled } from './soundPrefs';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  uninstallFakeAudio();
  localStorage.clear();
  vi.useRealTimers();
});

it('FR-SND-08 300 毫秒內的多個錯誤只播一次，之後的錯誤再播', async () => {
  const audio = installFakeAudio();
  playSfx('error');
  playSfx('error');
  vi.advanceTimersByTime(299);
  playSfx('error');
  await flushAudio();
  expect(audio.played('error')).toHaveLength(1);

  vi.advanceTimersByTime(1);
  playSfx('error');
  await flushAudio();
  expect(audio.played('error')).toHaveLength(2);
});

it('AC-SND-13 音效關閉時不播放也不下載', async () => {
  setSfxEnabled(false);
  const audio = installFakeAudio();
  preloadSfx(['button', 'error']);
  playSfx('button');
  playSfx('error');
  playSfx('badge');
  await flushAudio();

  expect(audio.sources).toHaveLength(0);
  expect(audio.requests).toHaveLength(0);
});

it('同一個音效只下載一次，重複按會各播一次', async () => {
  const audio = installFakeAudio();
  playSfx('button');
  playSfx('button');
  await flushAudio();

  expect(audio.requests).toEqual(['/sounds/button.wav']);
  expect(audio.played('button')).toHaveLength(2);
});

it('停止正在播放的音效', async () => {
  const audio = installFakeAudio();
  playSfx('badge');
  await flushAudio();
  stopSfx();

  expect(audio.isPlaying('badge')).toBe(false);
});

it('NFR-SND-03 音檔 404 時不拋出例外，下次再試', async () => {
  const audio = installFakeAudio({ isMissing: true });
  playSfx('button');
  await flushAudio();
  playSfx('button');
  await flushAudio();

  expect(audio.sources).toHaveLength(0);
  expect(audio.requests).toHaveLength(2);
});

it('被瀏覽器擋下的音效不會在解鎖後補播', async () => {
  const audio = installFakeAudio({ isBlocked: true });
  playSfx('error');
  await flushAudio();

  expect(audio.sources).toHaveLength(0);
});
