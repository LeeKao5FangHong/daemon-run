import { afterEach, describe, expect, it, vi } from 'vitest';

import { isOtherAudioPlaying } from './otherAudio';

const platform = vi.hoisted(() => ({ isNative: true }));
vi.mock('./platform', () => ({
  isNativeApp: () => platform.isNative,
  hasNativePlugin: () => true,
}));

const steps = vi.hoisted(() => [] as string[]);
const plugin = vi.hoisted(() => ({
  isOtherAudioPlaying: vi.fn(async () => {
    steps.push('ask');
    return { value: true };
  }),
}));
vi.mock('@capacitor/core', () => ({ registerPlugin: () => plugin }));

const audio = vi.hoisted(() => ({
  state: 'running' as AudioContextState,
  suspend: vi.fn(async () => {
    steps.push('suspend');
  }),
  resume: vi.fn(async () => {
    steps.push('resume');
  }),
}));
vi.mock('./audioEngine', () => ({ getAudioContext: () => audio }));

afterEach(() => {
  platform.isNative = true;
  audio.state = 'running';
  steps.length = 0;
  vi.clearAllMocks();
});

describe('其他 App 是否正在播放（FR-SND-03）', () => {
  it('自己的聲音也算在系統的播放中，先暫停自己的聲音再問，問完恢復', async () => {
    expect(await isOtherAudioPlaying()).toBe(true);
    expect(steps).toEqual(['suspend', 'ask', 'resume']);
  });

  it('自己沒有在播放時直接問', async () => {
    audio.state = 'suspended';
    plugin.isOtherAudioPlaying.mockResolvedValueOnce({ value: false });

    expect(await isOtherAudioPlaying()).toBe(false);
    expect(steps).toEqual([]);
    expect(audio.suspend).not.toHaveBeenCalled();
  });

  it('網頁查不到，一律回傳 false', async () => {
    platform.isNative = false;

    expect(await isOtherAudioPlaying()).toBe(false);
    expect(plugin.isOtherAudioPlaying).not.toHaveBeenCalled();
  });

  it('問不到時回傳 false，照常播放', async () => {
    plugin.isOtherAudioPlaying.mockRejectedValueOnce(new Error('not implemented'));

    expect(await isOtherAudioPlaying()).toBe(false);
    expect(audio.resume).toHaveBeenCalled();
  });
});
