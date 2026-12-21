// 「背景音樂」與「音效」的開關（FR-SND-01），只存在這台裝置，登出也不清除
const MUSIC_KEY = 'daemon-run:music';
const SFX_KEY = 'daemon-run:sfx';
type Key = typeof MUSIC_KEY | typeof SFX_KEY;

// 無法寫入（例如隱私模式）時只在這次生效
const unsaved = new Map<Key, boolean>();
const listeners = new Set<() => void>();

function read(key: Key, defaultValue: boolean): boolean {
  const pending = unsaved.get(key);
  if (pending !== undefined) return pending;
  try {
    const value = localStorage.getItem(key);
    return value === 'on' || value === 'off' ? value === 'on' : defaultValue;
  } catch {
    return defaultValue;
  }
}

function write(key: Key, isOn: boolean) {
  try {
    localStorage.setItem(key, isOn ? 'on' : 'off');
    unsaved.delete(key);
  } catch {
    unsaved.set(key, isOn);
  }
  listeners.forEach((listener) => listener());
}

// 使用者運動時可能在聽自己的音樂，所以背景音樂預設關閉
export const isMusicEnabled = () => read(MUSIC_KEY, false);
export const isSfxEnabled = () => read(SFX_KEY, true);
export const setMusicEnabled = (isOn: boolean) => write(MUSIC_KEY, isOn);
export const setSfxEnabled = (isOn: boolean) => write(SFX_KEY, isOn);

export function subscribeSoundPrefs(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
