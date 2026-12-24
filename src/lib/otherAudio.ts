import { registerPlugin } from '@capacitor/core';

import { getAudioContext } from './audioEngine';
import { hasNativePlugin, isNativeApp } from './platform';

// 原生端：android/app/src/main/java/app/daemonrun/AudioSessionPlugin.java
type AudioSessionPlugin = {
  isOtherAudioPlaying(): Promise<{ value: boolean }>;
};

const AudioSession = registerPlugin<AudioSessionPlugin>('AudioSession');

// 暫停自己的聲音後，等系統的播放狀態更新
const SETTLE_MS = 300;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// 其他 App 是否正在播放音樂或 Podcast（FR-SND-03：紀錄中不中斷使用者自己的音樂）。
// 系統只回報「有沒有媒體在播放」，自己的 Web Audio 也算在內，所以先暫停自己的聲音再問。
// 網頁查不到，一律回傳 false
export async function isOtherAudioPlaying(): Promise<boolean> {
  if (!isNativeApp() || !hasNativePlugin('AudioSession')) return false;
  const audio = getAudioContext();
  const wasRunning = audio?.state === 'running';
  try {
    if (wasRunning) {
      await audio.suspend();
      await wait(SETTLE_MS);
    }
    return (await AudioSession.isOtherAudioPlaying()).value;
  } catch {
    return false;
  } finally {
    if (wasRunning) void audio?.resume().catch(() => undefined);
  }
}
