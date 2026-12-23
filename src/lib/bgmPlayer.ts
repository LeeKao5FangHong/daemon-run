import { getAudioContext, loadSound } from './audioEngine';
import { isMusicEnabled, musicGain } from './soundPrefs';

export type BgmTrack = 'login' | 'workout' | 'shop';

const URLS: Record<BgmTrack, string> = {
  login: '/sounds/01-login.m4a',
  workout: '/sounds/02-workout.m4a',
  shop: '/sounds/03-shop.m4a',
};
const FADE_SEC = 1;
// 音樂比音效小聲約 9 dB，按鈕音效才不會被蓋掉；再乘上使用者設定的主音量與背景音樂音量
const BASE_VOLUME = 0.35;
const volume = () => BASE_VOLUME * musicGain();

type Playback = {
  track: BgmTrack;
  gain: GainNode;
  buffer: AudioBuffer | null;
  // 播放中才有；Web Audio 的來源不能暫停，所以停掉後從 offsetSec 重新開始
  source: AudioBufferSourceNode | null;
  startedAtSec: number;
  offsetSec: number;
};

let wanted: { track: BgmTrack; isPaused: boolean } | null = null;
let current: Playback | null = null;
let fading: { playback: Playback; timer: ReturnType<typeof setTimeout> } | null = null;
let isSyncQueued = false;
// 獲得徽章或配件的動畫顯示中：音樂先停，關掉後接續
const mutes = new Set<symbol>();

// 畫面宣告現在要哪一首。同一次畫面更新裡的多次宣告只處理最後的結果，換頁時才不會中斷
export function setBgm(track: BgmTrack | null, { isPaused = false } = {}) {
  wanted = track && { track, isPaused };
  if (isSyncQueued) return;
  isSyncQueued = true;
  queueMicrotask(() => {
    isSyncQueued = false;
    syncBgm();
  });
}

// 依宣告的音樂、開關與頁面是否在前景，決定播放、暫停或淡出
export function syncBgm() {
  if (!isMusicEnabled()) {
    stopNow();
    return;
  }
  if (document.hidden) endFade();
  if (current && current.track !== wanted?.track) fadeOut(current);
  if (!wanted) return;
  if (!current) current = takeBackFading(wanted.track) ?? load(wanted.track);
  if (!current) return;
  if (wanted.isPaused || document.hidden || mutes.size > 0) pause(current);
  else play(current);
  // 滑桿拉動時，正在播的音樂立即跟著變大小聲
  const audio = getAudioContext();
  if (audio && current) current.gain.gain.setValueAtTime(volume(), audio.currentTime);
}

function load(track: BgmTrack): Playback | null {
  const audio = getAudioContext();
  if (!audio) return null;
  const gain = audio.createGain();
  gain.gain.setValueAtTime(volume(), audio.currentTime);
  gain.connect(audio.destination);
  const playback: Playback = {
    track,
    gain,
    buffer: null,
    source: null,
    startedAtSec: 0,
    offsetSec: 0,
  };
  void loadSound(URLS[track]).then((buffer) => {
    if (current !== playback) return;
    if (buffer) {
      playback.buffer = buffer;
      syncBgm();
    } else {
      // 載入失敗：下次進入有音樂的畫面時再試
      current = null;
    }
  });
  return playback;
}

function play(playback: Playback) {
  const audio = getAudioContext();
  if (!audio || !playback.buffer || playback.source) return;
  const source = audio.createBufferSource();
  source.buffer = playback.buffer;
  source.loop = true;
  source.connect(playback.gain);
  // 聲音還沒解鎖時，AudioContext 的時間不會前進，解鎖後才從頭播出
  source.start(0, playback.offsetSec);
  playback.source = source;
  playback.startedAtSec = audio.currentTime;
}

function pause(playback: Playback) {
  const audio = getAudioContext();
  if (!audio || !playback.source || !playback.buffer) return;
  const playedSec = playback.offsetSec + audio.currentTime - playback.startedAtSec;
  playback.offsetSec = playedSec % playback.buffer.duration;
  playback.source.stop();
  playback.source.disconnect();
  playback.source = null;
}

function fadeOut(playback: Playback) {
  current = null;
  endFade();
  const audio = getAudioContext();
  if (!audio || !playback.source) {
    playback.gain.disconnect();
    return;
  }
  const { gain } = playback.gain;
  gain.setValueAtTime(volume(), audio.currentTime);
  gain.linearRampToValueAtTime(0, audio.currentTime + FADE_SEC);
  fading = { playback, timer: setTimeout(endFade, FADE_SEC * 1000) };
}

function endFade() {
  if (!fading) return;
  clearTimeout(fading.timer);
  pause(fading.playback);
  fading.playback.gain.disconnect();
  fading = null;
}

// 淡出途中又回到同一首：取消淡出並接續
function takeBackFading(track: BgmTrack): Playback | null {
  const audio = getAudioContext();
  if (!audio || fading?.playback.track !== track) return null;
  const { playback, timer } = fading;
  clearTimeout(timer);
  fading = null;
  playback.gain.gain.cancelScheduledValues(audio.currentTime);
  playback.gain.gain.setValueAtTime(volume(), audio.currentTime);
  return playback;
}

function stopNow() {
  endFade();
  if (!current) return;
  pause(current);
  current.gain.disconnect();
  current = null;
}

// 暫停背景音樂，回傳恢復用的函式；多個同時暫停時，全部恢復才接續播放
export function muteBgm() {
  const mute = Symbol('mute');
  mutes.add(mute);
  syncBgm();
  return () => {
    if (!mutes.delete(mute)) return;
    syncBgm();
  };
}

// 測試用
export function resetBgm() {
  wanted = null;
  mutes.clear();
  stopNow();
}
