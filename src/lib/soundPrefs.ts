// 「主音量」「背景音樂」「音效」的音量 0–100，只存在這台裝置，登出也不清除。
// 規格（FR-SND-01）原本是「背景音樂」與「音效」兩個開關，改成音量是暫定做法；0 就是關閉。
// 第一次使用的預設音量是 50。舊版存的是 on／off，讀到時當作 50（預設）／0
const MASTER_KEY = 'daemon-run:volume';
const MUSIC_KEY = 'daemon-run:music';
const SFX_KEY = 'daemon-run:sfx';
type Key = typeof MASTER_KEY | typeof MUSIC_KEY | typeof SFX_KEY;

export const MIN_VOLUME = 0;
export const MAX_VOLUME = 100;
export const DEFAULT_VOLUME = 50;

// 無法寫入（例如隱私模式）時只在這次生效
const unsaved = new Map<Key, number>();
// 關閉前的音量，再開啟時回到這個值（只在這次使用中記得）
const beforeOff = new Map<Key, number>();
const listeners = new Set<() => void>();

const clamp = (value: number) => Math.min(MAX_VOLUME, Math.max(MIN_VOLUME, Math.round(value)));

function read(key: Key): number {
  const pending = unsaved.get(key);
  if (pending !== undefined) return pending;
  try {
    const value = localStorage.getItem(key);
    if (value === 'on') return DEFAULT_VOLUME;
    if (value === 'off') return MIN_VOLUME;
    const volume = value === null || value.trim() === '' ? Number.NaN : Number(value);
    return Number.isFinite(volume) ? clamp(volume) : DEFAULT_VOLUME;
  } catch {
    return DEFAULT_VOLUME;
  }
}

function write(key: Key, volume: number) {
  const next = clamp(volume);
  try {
    localStorage.setItem(key, String(next));
    unsaved.delete(key);
  } catch {
    unsaved.set(key, next);
  }
  listeners.forEach((listener) => listener());
}

export const getMasterVolume = () => read(MASTER_KEY);
export const getMusicVolume = () => read(MUSIC_KEY);
export const getSfxVolume = () => read(SFX_KEY);
export const setMasterVolume = (volume: number) => write(MASTER_KEY, volume);
export const setMusicVolume = (volume: number) => write(MUSIC_KEY, volume);
export const setSfxVolume = (volume: number) => write(SFX_KEY, volume);

// 實際播放的音量比例 0–1：主音量乘上各自的音量
export const musicGain = () => (getMasterVolume() / MAX_VOLUME) * (getMusicVolume() / MAX_VOLUME);
export const sfxGain = () => (getMasterVolume() / MAX_VOLUME) * (getSfxVolume() / MAX_VOLUME);

// 主音量或自己的音量是 0 就是沒有聲音
export const isMusicEnabled = () => musicGain() > 0;
export const isSfxEnabled = () => sfxGain() > 0;

// 開／關：關閉就是把音量拉到 0；再開啟回到關閉前的音量（沒有就用預設 50），主音量是 0 時也一起拉回
function setEnabled(key: Key, isOn: boolean) {
  const volume = read(key);
  if (!isOn) {
    if (volume > MIN_VOLUME) beforeOff.set(key, volume);
    write(key, MIN_VOLUME);
    return;
  }
  if (volume === MIN_VOLUME) write(key, beforeOff.get(key) ?? DEFAULT_VOLUME);
  if (getMasterVolume() === MIN_VOLUME) write(MASTER_KEY, DEFAULT_VOLUME);
}

// 主音量的開／關（首頁與計時中的按鈕）：關閉是主音量拉到 0，背景音樂與音效一起沒聲音
export const isMasterEnabled = () => getMasterVolume() > MIN_VOLUME;
export function setMasterEnabled(isOn: boolean) {
  const volume = getMasterVolume();
  if (!isOn) {
    if (volume > MIN_VOLUME) beforeOff.set(MASTER_KEY, volume);
    write(MASTER_KEY, MIN_VOLUME);
  } else if (volume === MIN_VOLUME) {
    write(MASTER_KEY, beforeOff.get(MASTER_KEY) ?? DEFAULT_VOLUME);
  }
}

export const setMusicEnabled = (isOn: boolean) => setEnabled(MUSIC_KEY, isOn);
export const setSfxEnabled = (isOn: boolean) => setEnabled(SFX_KEY, isOn);

export function subscribeSoundPrefs(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
