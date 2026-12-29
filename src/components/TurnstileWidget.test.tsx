// TurnstileWidget（NFR-AUTH-07；215-abuse-protection design.md「TurnstileWidget 直接載入 Cloudflare 的 script，不加套件」）
import { act, render } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  TEST_SITE_KEY,
  TURNSTILE_SCRIPT_URL,
  TurnstileWidget,
  resetTurnstileLoaderForTest,
  type TurnstileWidgetHandle,
} from './TurnstileWidget';

// setup.ts 把這個元件換成測試替身；這裡測真正的元件
vi.unmock('@/components/TurnstileWidget');
vi.unmock('./TurnstileWidget');

type RenderOptions = Record<string, unknown> & {
  callback?: (token: string) => void;
  'expired-callback'?: () => void;
  'error-callback'?: () => void;
};

function installFakeTurnstile() {
  const rendered: RenderOptions[] = [];
  const api = {
    render: vi.fn((_container: HTMLElement, options: RenderOptions) => {
      rendered.push(options);
      return `widget-${rendered.length}`;
    }),
    reset: vi.fn(),
    remove: vi.fn(),
  };
  return { api, rendered };
}

function turnstileScripts() {
  return document.querySelectorAll(`script[src="${TURNSTILE_SCRIPT_URL}"]`);
}

beforeEach(() => {
  resetTurnstileLoaderForTest();
});

afterEach(() => {
  turnstileScripts().forEach((script) => script.remove());
  delete (window as { turnstile?: unknown }).turnstile;
  vi.unstubAllEnvs();
});

describe('TurnstileWidget', () => {
  it('loads the Cloudflare script once and renders every widget after it loads', async () => {
    const { api, rendered } = installFakeTurnstile();
    render(
      <>
        <TurnstileWidget action="login" onToken={() => undefined} />
        <TurnstileWidget action="signup" onToken={() => undefined} />
      </>,
    );

    expect(turnstileScripts()).toHaveLength(1);
    expect(api.render).not.toHaveBeenCalled();

    await act(async () => {
      (window as { turnstile?: unknown }).turnstile = api;
      turnstileScripts()[0]?.dispatchEvent(new Event('load'));
    });

    expect(rendered.map((options) => options.action)).toEqual(['login', 'signup']);
  });

  it('renders with the site key, action and the agreed options', async () => {
    const { api, rendered } = installFakeTurnstile();
    (window as { turnstile?: unknown }).turnstile = api;

    await act(async () => {
      render(<TurnstileWidget action="forgot_password" onToken={() => undefined} />);
    });

    expect(rendered[0]).toMatchObject({
      sitekey: TEST_SITE_KEY,
      action: 'forgot_password',
      appearance: 'interaction-only',
      language: 'zh-tw',
      theme: 'auto',
      'refresh-expired': 'auto',
    });
  });

  it('uses VITE_TURNSTILE_SITE_KEY when it is set', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'override-key');
    const { api, rendered } = installFakeTurnstile();
    (window as { turnstile?: unknown }).turnstile = api;

    await act(async () => {
      render(<TurnstileWidget action="login" onToken={() => undefined} />);
    });

    expect(rendered[0]?.sitekey).toBe('override-key');
  });

  it('reports the token on success and null when it expires or fails', async () => {
    const { api, rendered } = installFakeTurnstile();
    (window as { turnstile?: unknown }).turnstile = api;
    const onToken = vi.fn();

    await act(async () => {
      render(<TurnstileWidget action="login" onToken={onToken} />);
    });
    const options = rendered[0]!;

    act(() => options.callback?.('token-1'));
    act(() => options['expired-callback']?.());
    act(() => options['error-callback']?.());

    expect(onToken.mock.calls).toEqual([['token-1'], [null], [null]]);
  });

  it('reset() resets this widget and clears the token', async () => {
    const { api } = installFakeTurnstile();
    (window as { turnstile?: unknown }).turnstile = api;
    const onToken = vi.fn();
    const ref = createRef<TurnstileWidgetHandle>();

    await act(async () => {
      render(<TurnstileWidget ref={ref} action="login" onToken={onToken} />);
    });
    act(() => ref.current?.reset());

    expect(api.reset).toHaveBeenCalledWith('widget-1');
    expect(onToken).toHaveBeenLastCalledWith(null);
  });

  it('removes the widget when unmounted', async () => {
    const { api } = installFakeTurnstile();
    (window as { turnstile?: unknown }).turnstile = api;

    let unmount = () => undefined as void;
    await act(async () => {
      ({ unmount } = render(<TurnstileWidget action="login" onToken={() => undefined} />));
    });
    unmount();

    expect(api.remove).toHaveBeenCalledWith('widget-1');
  });
});

describe('TurnstileWidget when Cloudflare is unreachable', () => {
  it('reset() loads the script again after it failed to load', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { api, rendered } = installFakeTurnstile();
    const ref = createRef<TurnstileWidgetHandle>();
    render(<TurnstileWidget ref={ref} action="login" onToken={() => undefined} />);

    await act(async () => {
      turnstileScripts()[0]?.dispatchEvent(new Event('error'));
    });
    turnstileScripts().forEach((script) => script.remove());

    act(() => ref.current?.reset());
    expect(turnstileScripts()).toHaveLength(1);

    await act(async () => {
      (window as { turnstile?: unknown }).turnstile = api;
      turnstileScripts()[0]?.dispatchEvent(new Event('load'));
    });
    expect(rendered).toHaveLength(1);
  });

  it('does not take up space while Turnstile shows nothing', () => {
    const { container } = render(<TurnstileWidget action="login" onToken={() => undefined} />);
    expect(container.firstElementChild).toHaveClass('empty:hidden');
  });
});
