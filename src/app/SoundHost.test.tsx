import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FieldError } from '@/components/FieldError';
import { getAudioContext } from '@/lib/audioEngine';
import { authService } from '@/lib/auth';
import { setMusicEnabled, setSfxEnabled } from '@/lib/soundPrefs';
import { zhTW } from '@/locales/zh-TW';
import { flushAudio, installFakeAudio, uninstallFakeAudio } from '@/test/fakeAudio';

import { Providers } from './providers';
import { routes } from './router';
import { SoundHost } from './SoundHost';

const SLOW_RENDER_MS = 5000;
vi.setConfig({ testTimeout: 15_000 });

afterEach(() => {
  uninstallFakeAudio();
  vi.restoreAllMocks();
  localStorage.clear();
});

async function renderSignedOut(path: string) {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(null);
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <Providers>
      <RouterProvider router={router} />
      <SoundHost />
    </Providers>,
  );
  await screen.findByRole('heading', { name: zhTW.auth.login.title }, { timeout: SLOW_RENDER_MS });
  await act(flushAudio);
  return router;
}

const USER = {
  id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
  email: 'ming@example.com',
  emailVerified: true,
  hasProfile: true,
};

async function renderSignedIn(path: string) {
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(USER);
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <Providers>
      <RouterProvider router={router} />
      <SoundHost />
    </Providers>,
  );
  await screen.findAllByRole('button', { name: zhTW.nav.openMenu }, { timeout: SLOW_RENDER_MS });
  await act(flushAudio);
  return router;
}

describe('登入音樂', () => {
  it('AC-SND-03 從登入頁切換到註冊頁、忘記密碼頁時接續播放，到歡迎頁才淡出', async () => {
    setMusicEnabled(true);
    const audio = installFakeAudio();
    const router = await renderSignedOut('/login');
    await userEvent.click(document.body);
    expect(audio.played('login')).toHaveLength(1);

    await act(() => router.navigate('/register'));
    await act(flushAudio);
    expect(router.state.location.pathname).toBe('/register');
    expect(audio.played('login')).toHaveLength(1);
    expect(audio.isPlaying('login')).toBe(true);
    expect(audio.gains[0]?.ramps).toEqual([]);

    await act(() => router.navigate('/forgot-password'));
    await act(flushAudio);
    expect(audio.played('login')).toHaveLength(1);
    expect(audio.gains[0]?.ramps).toEqual([]);

    await act(() => router.navigate('/welcome'));
    await act(flushAudio);
    expect(audio.gains[0]?.ramps).toHaveLength(1);
  });

  it('AC-SND-04 背景音樂關閉時，登入頁沒有音樂，也沒有下載音樂檔', async () => {
    setMusicEnabled(false);
    const audio = installFakeAudio();
    await renderSignedOut('/login');
    await userEvent.click(document.body);
    await act(flushAudio);

    expect(audio.played('login')).toHaveLength(0);
    expect(audio.requests.filter((url) => url.endsWith('.m4a'))).toHaveLength(0);
  });

  it('AC-SND-15 登入成功進入首頁時，登入音樂接續播放，不從頭開始', async () => {
    const audio = installFakeAudio();
    vi.spyOn(authService, 'login').mockResolvedValue(USER);
    await renderSignedOut('/login');
    await userEvent.click(document.body);
    expect(audio.played('login')).toHaveLength(1);

    await userEvent.type(screen.getByLabelText(zhTW.auth.fields.email), USER.email);
    await userEvent.type(screen.getByLabelText(zhTW.auth.fields.password), 'abc12345');
    await userEvent.click(screen.getByRole('button', { name: zhTW.auth.login.submit }));
    await screen.findByRole(
      'link',
      { name: zhTW.home.links.overview },
      { timeout: SLOW_RENDER_MS },
    );
    await act(flushAudio);

    expect(audio.played('login')).toHaveLength(1);
    expect(audio.isPlaying('login')).toBe(true);
    expect(audio.gains[0]?.ramps).toEqual([]);
  });

  it('AC-SND-08 擋下自動播放時沒有錯誤訊息，點擊畫面後開始播放', async () => {
    setMusicEnabled(true);
    installFakeAudio({ isBlocked: true });
    await renderSignedOut('/login');
    // 被擋下時 AudioContext 是暫停的，時間不前進、不會出聲
    expect(getAudioContext()?.state).toBe('suspended');
    expect(screen.queryByText(/錯誤|失敗/)).not.toBeInTheDocument();

    await userEvent.click(document.body);
    await act(flushAudio);
    expect(getAudioContext()?.state).toBe('running');
  });
});

function renderButtons(onSave = vi.fn()) {
  render(
    <>
      <button type="button" onClick={onSave}>
        <span>儲存</span>
      </button>
      <button type="button" disabled>
        停用
      </button>
      <button type="button" role="switch" aria-checked={false}>
        開關
      </button>
      <button type="button" aria-pressed={false}>
        分頁
      </button>
      <a href="#text">文字連結</a>
      <a href="#start" data-sfx="button">
        開始運動
      </a>
      <input aria-label="暱稱" />
      <SoundHost />
    </>,
  );
  return onSave;
}

describe('按鈕音效', () => {
  it('AC-SND-09 可用的按鈕播放一次，停用中的沒有聲音', async () => {
    const audio = installFakeAudio();
    renderButtons();

    await userEvent.click(screen.getByText('儲存'));
    expect(audio.played('button')).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: '停用' }));
    expect(audio.played('button')).toHaveLength(1);
  });

  it('FR-SND-07 開關、分頁、文字連結與輸入框沒有聲音，外觀是按鈕的連結有', async () => {
    const audio = installFakeAudio();
    renderButtons();

    await userEvent.click(screen.getByRole('switch'));
    await userEvent.click(screen.getByRole('button', { name: '分頁' }));
    await userEvent.click(screen.getByRole('link', { name: '文字連結' }));
    await userEvent.click(screen.getByRole('textbox'));
    expect(audio.played('button')).toHaveLength(0);

    await userEvent.click(screen.getByRole('link', { name: '開始運動' }));
    expect(audio.played('button')).toHaveLength(1);
  });

  it('AC-SND-13 音效關閉時按鈕與錯誤都沒有聲音，錯誤文字照常顯示', async () => {
    setSfxEnabled(false);
    const audio = installFakeAudio();
    const onSave = renderButtons();
    render(<FieldError message="請輸入 20–200 kg" />);

    await userEvent.click(screen.getByText('儲存'));
    await act(flushAudio);

    expect(audio.sources).toHaveLength(0);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(screen.getByText('請輸入 20–200 kg')).toBeInTheDocument();
  });

  it('AC-SND-14 音檔無法載入時，按鈕的動作照常完成，沒有錯誤訊息', async () => {
    const audio = installFakeAudio({ isMissing: true });
    const onSave = renderButtons();

    await userEvent.click(screen.getByText('儲存'));
    await act(flushAudio);

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(audio.sources).toHaveLength(0);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('商店音樂', () => {
  it('AC-SND-16 從商店進入衣櫃時，商店音樂接續播放，不從頭開始', async () => {
    const audio = installFakeAudio();
    const router = await renderSignedIn('/shop');
    await userEvent.click(document.body);
    await act(flushAudio);
    expect(audio.played('shop')).toHaveLength(1);

    await act(() => router.navigate('/character/wardrobe'));
    await act(flushAudio);
    expect(audio.played('shop')).toHaveLength(1);
    expect(audio.isPlaying('shop')).toBe(true);
    expect(audio.gains[0]?.ramps).toEqual([]);
  });

  it('AC-SND-06 從商店回到首頁時，商店音樂淡出，改播登入音樂', async () => {
    const audio = installFakeAudio();
    const router = await renderSignedIn('/shop');
    await userEvent.click(document.body);
    await act(flushAudio);

    await act(() => router.navigate('/'));
    await act(flushAudio);
    expect(audio.gains[0]?.ramps).toHaveLength(1);
    expect(audio.played('login')).toHaveLength(1);
  });
});

describe('漢堡選單', () => {
  it('AC-SND-18 點選單裡的項目播放一次按鈕音效', async () => {
    const audio = installFakeAudio();
    await renderSignedIn('/');

    const [openMenu] = screen.getAllByRole('button', { name: zhTW.nav.openMenu });
    await userEvent.click(openMenu!);
    const before = audio.played('button').length;
    const menu = screen.getByRole('navigation', { name: zhTW.nav.main, hidden: true });
    const [item] = within(menu).getAllByRole('link', { hidden: true });
    await userEvent.click(item!);
    expect(audio.played('button')).toHaveLength(before + 1);
  });
});
