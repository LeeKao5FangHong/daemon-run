import type { SupabaseClient } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { notifyAccountSecurity } from '../../_shared/accountSecurity.ts';
import type { ApiDeps } from '../deps.ts';
import {
  deviceKindOf,
  deviceLabelOf,
  deviceTokenOrNew,
  newDeviceToken,
  recordSignInDevice,
} from './devices.ts';

vi.mock('../../_shared/accountSecurity.ts', () => ({ notifyAccountSecurity: vi.fn() }));

const UA = {
  chromeWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  edgeWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  safariIphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  chromeIphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
  samsungAndroid:
    'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
  firefoxMac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.7; rv:133.0) Gecko/20100101 Firefox/133.0',
};

describe('deviceLabelOf', () => {
  it.each([
    [UA.chromeWindows, 'Windows・Chrome'],
    [UA.edgeWindows, 'Windows・Edge'],
    [UA.safariIphone, 'iPhone・Safari'],
    [UA.chromeIphone, 'iPhone・Chrome'],
    [UA.samsungAndroid, 'Android・Samsung Internet'],
    [UA.firefoxMac, 'macOS・Firefox'],
    ['curl/8.0', '未知的裝置'],
    [undefined, '未知的裝置'],
  ])('%s → %s', (userAgent, label) => {
    expect(deviceLabelOf(userAgent)).toBe(label);
  });
});

describe('裝置識別', () => {
  it('新的識別是 43 字元的 base64url，每次都不同', () => {
    const a = newDeviceToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(newDeviceToken()).not.toBe(a);
  });

  it('沿用格式正確的 Cookie，格式不對或沒有時換新的', () => {
    const token = newDeviceToken();
    expect(deviceTokenOrNew(token)).toBe(token);
    expect(deviceTokenOrNew('short')).not.toBe('short');
    expect(deviceTokenOrNew(undefined)).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
});

function depsWithRpc(result: { data: unknown; error: unknown }) {
  const rpc = vi.fn(async () => result);
  const admin = { rpc } as unknown as SupabaseClient;
  return { deps: { admin, userAgent: UA.chromeWindows } as ApiDeps, rpc };
}

const device = {
  userId: 'user-1',
  email: 'a@example.com',
  token: 'A'.repeat(43),
};

describe('recordSignInDevice', () => {
  beforeEach(() => {
    vi.mocked(notifyAccountSecurity).mockClear();
  });

  it('AC-NOTI-09 不認得的裝置、帳號原本有其他裝置：登記並發新裝置通知', async () => {
    const { deps, rpc } = depsWithRpc({ data: true, error: null });
    await recordSignInDevice(deps, { ...device, notifyIfNew: true });

    expect(rpc).toHaveBeenCalledWith('register_login_device', {
      p_user_id: 'user-1',
      p_token_hash: expect.stringMatching(/^[0-9a-f]{64}$/),
      p_label: 'Windows・Chrome',
    });
    expect(notifyAccountSecurity).toHaveBeenCalledWith(deps, {
      userId: 'user-1',
      email: 'a@example.com',
      kind: 'new_device',
      deviceLabel: 'Windows・Chrome',
      deviceKind: 'desktop',
    });
  });

  it('AC-NOTI-10 已知的裝置：不發通知', async () => {
    const { deps } = depsWithRpc({ data: false, error: null });
    await recordSignInDevice(deps, { ...device, notifyIfNew: true });
    expect(notifyAccountSecurity).not.toHaveBeenCalled();
  });

  it('AC-NOTI-11 點驗證連結的第一次登入只登記、不發通知', async () => {
    const { deps, rpc } = depsWithRpc({ data: true, error: null });
    await recordSignInDevice(deps, { ...device, notifyIfNew: false });
    expect(rpc).toHaveBeenCalledOnce();
    expect(notifyAccountSecurity).not.toHaveBeenCalled();
  });

  it('資料庫存的是雜湊，不是 Cookie 原值', async () => {
    const { deps, rpc } = depsWithRpc({ data: false, error: null });
    await recordSignInDevice(deps, { ...device, notifyIfNew: true });
    const args = (rpc.mock.calls[0] as unknown as [string, Record<string, string>])[1];
    expect(args.p_token_hash).not.toContain(device.token);
  });

  it('登記失敗時不丟錯、不通知', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { deps } = depsWithRpc({ data: null, error: new Error('db down') });
    await expect(
      recordSignInDevice(deps, { ...device, notifyIfNew: true }),
    ).resolves.toBeUndefined();
    expect(notifyAccountSecurity).not.toHaveBeenCalled();
    error.mockRestore();
  });
});

describe('deviceKindOf', () => {
  it('手機與平板是 mobile，其他與認不出來的是 desktop', () => {
    expect(
      deviceKindOf('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1'),
    ).toBe('mobile');
    expect(deviceKindOf('Mozilla/5.0 (Linux; Android 14) Chrome/120.0 Mobile')).toBe('mobile');
    expect(deviceKindOf('Mozilla/5.0 (Windows NT 10.0) Chrome/120.0')).toBe('desktop');
    expect(deviceKindOf(undefined)).toBe('desktop');
  });
});
