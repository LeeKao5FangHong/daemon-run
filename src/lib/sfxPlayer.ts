import { getAudioContext, loadSound, unlockAudio } from './audioEngine';
import { isSfxEnabled, sfxGain } from './soundPrefs';

export type SfxName = 'button' | 'error' | 'badge';

const URLS: Record<SfxName, string> = {
  button: '/sounds/button.wav',
  error: '/sounds/error.wav',
  badge: '/sounds/badge.wav',
};
// 這段時間內的錯誤算同時出現，只播一次（FR-SND-08）；紅字與上方小提示也是同一個錯誤
const ERROR_MERGE_MS = 300;
// 還在載入或解鎖時，超過這個時間就不補播，避免聲音和操作對不上
const MAX_DELAY_MS = 300;

const buffers = new Map<SfxName, Promise<AudioBuffer | null>>();
const playing = new Set<AudioBufferSourceNode>();
let lastErrorAt = Number.NEGATIVE_INFINITY;

function load(name: SfxName): Promise<AudioBuffer | null> {
  const cached = buffers.get(name);
  if (cached) return cached;
  const loading = loadSound(URLS[name]).then((buffer) => {
    // 載入失敗時不留下結果，下次需要時再試
    if (!buffer) buffers.delete(name);
    return buffer;
  });
  buffers.set(name, loading);
  return loading;
}

export function preloadSfx(names: SfxName[]) {
  if (!isSfxEnabled()) return;
  names.forEach((name) => void load(name));
}

export function playSfx(name: SfxName) {
  if (!isSfxEnabled()) return;
  const requestedAt = Date.now();
  if (name === 'error') {
    if (requestedAt - lastErrorAt < ERROR_MERGE_MS) return;
    lastErrorAt = requestedAt;
  }
  // 解鎖要在使用者操作的當下呼叫，不能等載入完
  void Promise.all([load(name), unlockAudio()]).then(([buffer]) => {
    if (!buffer || !isSfxEnabled() || Date.now() - requestedAt > MAX_DELAY_MS) return;
    start(buffer);
  });
}

function start(buffer: AudioBuffer) {
  const audio = getAudioContext();
  if (audio?.state !== 'running') return;
  const source = audio.createBufferSource();
  source.buffer = buffer;
  // 主音量乘上音效音量
  const gain = audio.createGain();
  gain.gain.value = sfxGain();
  source.connect(gain);
  gain.connect(audio.destination);
  source.addEventListener('ended', () => playing.delete(source));
  playing.add(source);
  source.start();
}

export function stopSfx() {
  playing.forEach((source) => source.stop());
  playing.clear();
}

// 測試用
export function resetSfx() {
  stopSfx();
  buffers.clear();
  lastErrorAt = Number.NEGATIVE_INFINITY;
}
