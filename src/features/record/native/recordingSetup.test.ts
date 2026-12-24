import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  askNotificationPermissionOnce,
  checkNativeLocationPermission,
  dismissBatteryHint,
  isBatteryHintDismissed,
  isBatteryRestricted,
} from './recordingSetup';

const platform = vi.hoisted(() => ({ isAndroid: true, hasPlugin: true }));
vi.mock('@/lib/platform', () => ({
  isAndroidApp: () => platform.isAndroid,
  hasNativePlugin: () => platform.hasPlugin,
}));

const plugin = vi.hoisted(() => ({
  checkPermissions: vi.fn(async () => ({ location: 'granted', notifications: 'prompt' })),
  requestNotificationPermission: vi.fn(async () => ({ notifications: 'granted' })),
  getBatteryOptimization: vi.fn(async () => ({ isRestricted: true })),
  openAppSettings: vi.fn(async () => undefined),
}));
vi.mock('@capacitor/core', () => ({ registerPlugin: () => plugin }));

afterEach(() => {
  platform.isAndroid = true;
  platform.hasPlugin = true;
  localStorage.clear();
  vi.clearAllMocks();
});

describe('開始 GPS 紀錄前的準備（Android App）', () => {
  it('定位權限問原生；只允許大概位置等其他狀態都當作還沒允許', async () => {
    expect(await checkNativeLocationPermission()).toBe('granted');

    plugin.checkPermissions.mockResolvedValueOnce({
      location: 'prompt-with-rationale',
      notifications: 'granted',
    });
    expect(await checkNativeLocationPermission()).toBe('prompt');
  });

  it('網頁或沒有原生 plugin 時回傳 null，改用網頁的查詢', async () => {
    platform.isAndroid = false;
    expect(await checkNativeLocationPermission()).toBeNull();
    platform.isAndroid = true;
    platform.hasPlugin = false;
    expect(await checkNativeLocationPermission()).toBeNull();
    expect(plugin.checkPermissions).not.toHaveBeenCalled();
  });

  it('通知權限還沒問過才問；拒絕過就不再問', async () => {
    await askNotificationPermissionOnce();
    expect(plugin.requestNotificationPermission).toHaveBeenCalledTimes(1);

    plugin.checkPermissions.mockResolvedValueOnce({ location: 'granted', notifications: 'denied' });
    await askNotificationPermissionOnce();
    expect(plugin.requestNotificationPermission).toHaveBeenCalledTimes(1);
  });

  it('電池最佳化的狀態；問不到時當作沒有限制，不擋紀錄', async () => {
    expect(await isBatteryRestricted()).toBe(true);
    plugin.getBatteryOptimization.mockRejectedValueOnce(new Error('not implemented'));
    expect(await isBatteryRestricted()).toBe(false);
  });

  it('電池設定的提示關掉後不再主動出現', () => {
    expect(isBatteryHintDismissed()).toBe(false);
    dismissBatteryHint();
    expect(isBatteryHintDismissed()).toBe(true);
  });
});
