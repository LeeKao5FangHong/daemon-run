import { vi } from 'vitest';

import { resetAudioEngine } from '@/lib/audioEngine';
import { resetBgm } from '@/lib/bgmPlayer';
import { resetSfx } from '@/lib/sfxPlayer';

type FakeSource = { url: string; offsetSec: number; isLooping: boolean; isStopped: boolean };

export type FakeAudio = {
  // 依序記下開始播放的聲音
  sources: FakeSource[];
  gains: { value: number; ramps: [value: number, atSec: number][] }[];
  // 下載過的音檔
  requests: string[];
  // AudioContext 的時間，由測試推進
  now: number;
  played: (name: string) => FakeSource[];
  isPlaying: (name: string) => boolean;
};

type Options = { isBlocked?: boolean; isMissing?: boolean };

// jsdom 沒有 Web Audio：用假的記下播了什麼。isBlocked：第一次操作前擋下播放；isMissing：音檔 404
export function installFakeAudio({
  isBlocked = false,
  isMissing = false,
}: Options = {}): FakeAudio {
  const sources: FakeSource[] = [];
  const audio: FakeAudio = {
    sources,
    gains: [],
    requests: [],
    now: 0,
    played: (name) => sources.filter((source) => source.url.includes(name)),
    isPlaying: (name) => sources.some((s) => s.url.includes(name) && !s.isStopped),
  };

  class FakeAudioContext {
    state = isBlocked ? 'suspended' : 'running';
    destination = {};
    get currentTime() {
      return audio.now;
    }
    resume() {
      // 沒有使用者操作時，瀏覽器會讓 resume 一直等
      if (isBlocked && !hasGesture) return new Promise<void>(() => undefined);
      this.state = 'running';
      return Promise.resolve();
    }
    decodeAudioData(data: { url: string }) {
      return Promise.resolve({ url: data.url, duration: 30 });
    }
    createGain() {
      const record: FakeAudio['gains'][number] = { value: 1, ramps: [] };
      audio.gains.push(record);
      return {
        connect: vi.fn(),
        disconnect: vi.fn(),
        gain: {
          setValueAtTime: (value: number) => (record.value = value),
          linearRampToValueAtTime: (value: number, at: number) => record.ramps.push([value, at]),
          cancelScheduledValues: () => (record.ramps = []),
        },
      };
    }
    createBufferSource() {
      const record: FakeSource = { url: '', offsetSec: 0, isLooping: false, isStopped: false };
      return {
        set buffer(buffer: { url: string }) {
          record.url = buffer.url;
        },
        set loop(isLooping: boolean) {
          record.isLooping = isLooping;
        },
        connect: vi.fn(),
        disconnect: vi.fn(),
        addEventListener: vi.fn(),
        start: (_when?: number, offsetSec = 0) => {
          record.offsetSec = offsetSec;
          sources.push(record);
        },
        stop: () => (record.isStopped = true),
      };
    }
  }

  let hasGesture = false;
  const markGesture = () => (hasGesture = true);
  // window 的捕獲階段比 SoundHost 掛在 document 的更早
  window.addEventListener('pointerdown', markGesture, { capture: true, once: true });
  window.addEventListener('click', markGesture, { capture: true, once: true });

  vi.stubGlobal('AudioContext', FakeAudioContext);
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      audio.requests.push(url);
      return Promise.resolve({
        ok: !isMissing,
        status: isMissing ? 404 : 200,
        arrayBuffer: () => Promise.resolve({ url }),
      });
    }),
  );
  return audio;
}

export function uninstallFakeAudio() {
  resetBgm();
  resetSfx();
  resetAudioEngine();
  vi.unstubAllGlobals();
}

// 等載入、解碼與合併宣告的 microtask 都跑完；假時鐘下也能用
export async function flushAudio() {
  for (let i = 0; i < 20; i += 1) await Promise.resolve();
}

export function setPageHidden(isHidden: boolean) {
  Object.defineProperty(document, 'hidden', { configurable: true, value: isHidden });
  document.dispatchEvent(new Event('visibilitychange'));
}
