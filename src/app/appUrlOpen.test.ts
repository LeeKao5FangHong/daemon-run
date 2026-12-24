import { afterEach, describe, expect, it, vi } from 'vitest';

import { listenAppUrlOpen, toInAppPath } from './appUrlOpen';

const platform = vi.hoisted(() => ({ isNative: false }));
vi.mock('@/lib/platform', () => ({ isNativeApp: () => platform.isNative }));

type UrlOpenListener = (event: { url: string }) => void;
const app = vi.hoisted(() => ({
  listener: null as UrlOpenListener | null,
  remove: vi.fn(async () => undefined),
}));
vi.mock('@capacitor/app', () => ({
  App: {
    addListener: vi.fn(async (_event: string, listener: UrlOpenListener) => {
      app.listener = listener;
      return { remove: app.remove };
    }),
  },
}));

afterEach(() => {
  platform.isNative = false;
  app.listener = null;
  app.remove.mockClear();
});

describe('連結開啟 App（#241）', () => {
  it('網站網域的連結取出路徑與參數', () => {
    expect(toInAppPath('https://beta.daemon-run.app/register/verified?token_hash=abc')).toBe(
      '/register/verified?token_hash=abc',
    );
    expect(toInAppPath('https://daemon-run.app/history/1#top')).toBe('/history/1#top');
  });

  it('其他網域、自訂 scheme 與無效網址不處理', () => {
    expect(toInAppPath('https://evil.example/register/verified')).toBeNull();
    expect(toInAppPath('app.daemonrun://register/verified')).toBeNull();
    expect(toInAppPath('not a url')).toBeNull();
  });

  it('在 App 裡收到驗證信連結時換到驗證頁，停止後移除監聽', async () => {
    platform.isNative = true;
    const navigate = vi.fn();

    const stop = listenAppUrlOpen(navigate);
    await Promise.resolve();
    app.listener?.({ url: 'https://beta.daemon-run.app/register/verified?token_hash=abc' });
    app.listener?.({ url: 'https://evil.example/' });
    stop();
    await Promise.resolve();

    expect(navigate.mock.calls).toEqual([['/register/verified?token_hash=abc']]);
    expect(app.remove).toHaveBeenCalled();
  });

  it('網頁版不監聽', () => {
    listenAppUrlOpen(vi.fn());

    expect(app.listener).toBeNull();
  });
});
