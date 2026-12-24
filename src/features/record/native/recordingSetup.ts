import { registerPlugin } from '@capacitor/core';

import { hasNativePlugin, isAndroidApp } from '@/lib/platform';

// 開始 GPS 紀錄前的準備（Android App）：原生的定位與通知權限、電池最佳化。
// 原生端：android/app/src/main/java/app/daemonrun/RecordingSetupPlugin.java
type PermissionValue = 'granted' | 'denied' | 'prompt' | 'prompt-with-rationale';

type RecordingSetupPlugin = {
  checkPermissions(): Promise<{ location: PermissionValue; notifications: PermissionValue }>;
  requestNotificationPermission(): Promise<{ notifications: PermissionValue }>;
  getBatteryOptimization(): Promise<{ isRestricted: boolean }>;
  openAppSettings(): Promise<void>;
};

const RecordingSetup = registerPlugin<RecordingSetupPlugin>('RecordingSetup');

const isAvailable = () => isAndroidApp() && hasNativePlugin('RecordingSetup');

export type NativeLocationPermission = 'granted' | 'denied' | 'prompt';

// App 的定位權限。WebView 的 navigator.permissions 查不到原生的權限（一律是 prompt），
// 所以 App 改問原生；網頁或沒有這個 plugin 時回傳 null，照網頁的方式查詢
export async function checkNativeLocationPermission(): Promise<NativeLocationPermission | null> {
  if (!isAvailable()) return null;
  try {
    const { location } = await RecordingSetup.checkPermissions();
    return location === 'granted' || location === 'denied' ? location : 'prompt';
  } catch {
    return null;
  }
}

// 紀錄中的常駐通知（時間、距離、暫停按鈕）在 Android 13 以上要通知權限。
// 還沒問過才問；使用者拒絕過就不再問，照常紀錄，只是看不到通知（不催促）
export async function askNotificationPermissionOnce(): Promise<void> {
  if (!isAvailable()) return;
  try {
    const { notifications } = await RecordingSetup.checkPermissions();
    if (notifications === 'prompt' || notifications === 'prompt-with-rationale') {
      await RecordingSetup.requestNotificationPermission();
    }
  } catch {
    // 問不了就算了，不影響紀錄
  }
}

// 電池用量是否為「最佳化」（鎖螢幕後可能被系統關掉背景定位）
export async function isBatteryRestricted(): Promise<boolean> {
  if (!isAvailable()) return false;
  try {
    return (await RecordingSetup.getBatteryOptimization()).isRestricted;
  } catch {
    return false;
  }
}

// 開 App 資訊頁（權限、通知、電池用量）。打不開時回傳 false
export async function openAppSettings(): Promise<boolean> {
  if (!isAvailable()) return false;
  try {
    await RecordingSetup.openAppSettings();
    return true;
  } catch {
    return false;
  }
}

const BATTERY_HINT_KEY = 'daemon-run:battery-hint-dismissed';

// 電池設定的提示只主動出現一次；之後使用者可以自己到設定改
export function isBatteryHintDismissed(): boolean {
  try {
    return localStorage.getItem(BATTERY_HINT_KEY) !== null;
  } catch {
    return true;
  }
}

export function dismissBatteryHint() {
  try {
    localStorage.setItem(BATTERY_HINT_KEY, '1');
  } catch {
    // 寫不進去時下次會再提示一次
  }
}
