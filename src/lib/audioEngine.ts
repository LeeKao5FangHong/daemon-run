import { fetchAsset } from './apiClient';

// 音樂與音效共用的 Web Audio。任何失敗都不拋出例外、不提示（NFR-SND-03）
let context: AudioContext | null = null;

// 瀏覽器不支援（或測試環境）時回傳 null
export function getAudioContext(): AudioContext | null {
  if (context) return context;
  if (typeof AudioContext === 'undefined') return null;
  try {
    context = new AudioContext();
  } catch {
    return null;
  }
  return context;
}

// 瀏覽器在使用者第一次操作前會擋下聲音；iOS 來電等中斷後也要重新啟動（FR-SND-06）
export async function unlockAudio(): Promise<void> {
  const audio = getAudioContext();
  if (!audio || audio.state === 'running') return;
  try {
    await audio.resume();
  } catch {
    // 還不能播放，等下一次操作
  }
}

export async function loadSound(url: string): Promise<AudioBuffer | null> {
  const audio = getAudioContext();
  if (!audio) return null;
  try {
    return await audio.decodeAudioData(await fetchAsset(url));
  } catch {
    return null;
  }
}

// 測試用：每個測試換新的 AudioContext
export function resetAudioEngine() {
  context = null;
}
