import { useSyncExternalStore } from 'react';

import {
  getMasterVolume,
  getMusicVolume,
  getSfxVolume,
  isMasterEnabled,
  isMusicEnabled,
  isSfxEnabled,
  setMasterEnabled,
  setMasterVolume,
  setMusicEnabled,
  setMusicVolume,
  setSfxEnabled,
  setSfxVolume,
  subscribeSoundPrefs,
} from '@/lib/soundPrefs';

export function useSoundPrefs() {
  const masterEnabled = useSyncExternalStore(subscribeSoundPrefs, isMasterEnabled);
  const musicEnabled = useSyncExternalStore(subscribeSoundPrefs, isMusicEnabled);
  const sfxEnabled = useSyncExternalStore(subscribeSoundPrefs, isSfxEnabled);
  const masterVolume = useSyncExternalStore(subscribeSoundPrefs, getMasterVolume);
  const musicVolume = useSyncExternalStore(subscribeSoundPrefs, getMusicVolume);
  const sfxVolume = useSyncExternalStore(subscribeSoundPrefs, getSfxVolume);
  return {
    masterEnabled,
    musicEnabled,
    sfxEnabled,
    masterVolume,
    musicVolume,
    sfxVolume,
    setMasterEnabled,
    setMusicEnabled,
    setSfxEnabled,
    setMasterVolume,
    setMusicVolume,
    setSfxVolume,
  };
}
