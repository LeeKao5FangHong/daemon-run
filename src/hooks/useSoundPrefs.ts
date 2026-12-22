import { useSyncExternalStore } from 'react';

import {
  isMusicEnabled,
  isSfxEnabled,
  setMusicEnabled,
  setSfxEnabled,
  subscribeSoundPrefs,
} from '@/lib/soundPrefs';

export function useSoundPrefs() {
  const musicEnabled = useSyncExternalStore(subscribeSoundPrefs, isMusicEnabled);
  const sfxEnabled = useSyncExternalStore(subscribeSoundPrefs, isSfxEnabled);
  return { musicEnabled, sfxEnabled, setMusicEnabled, setSfxEnabled };
}
