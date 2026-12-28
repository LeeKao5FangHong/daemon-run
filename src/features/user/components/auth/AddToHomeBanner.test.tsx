import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { AddToHomeBanner, showAddToHomeBanner } from './AddToHomeBanner';

const text = zhTW.auth.addToHome;

const platform = vi.hoisted(() => ({ isNative: false }));
vi.mock('@/lib/platform', () => ({ isNativeApp: () => platform.isNative }));

function renderAt(path = '/', userAgent = 'iPhone') {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AddToHomeBanner />
    </MemoryRouter>,
  );
}

const banner = () => screen.queryByRole('complementary', { name: text.title });

describe('AC-AUTH-19、AC-AUTH-20 AddToHomeBanner', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    platform.isNative = false;
  });

  it('App 裡不顯示：App 本身就在主畫面（#238）', () => {
    platform.isNative = true;
    renderAt('/', 'Mozilla/5.0 (Linux; Android 17) wv');

    expect(banner()).not.toBeInTheDocument();
  });

  it('手機瀏覽器的首頁顯示，「看教學」開啟加到主畫面彈窗', async () => {
    renderAt();
    await userEvent.click(screen.getByRole('button', { name: text.bannerAction }));

    expect(screen.getByRole('dialog')).toHaveTextContent(text.iosSteps[1]);
  });

  it('測試按鈕：桌面瀏覽器、關閉過也能立刻顯示', async () => {
    localStorage.setItem('addToHomeBannerDismissed', '1');
    renderAt('/', 'Macintosh');
    expect(banner()).not.toBeInTheDocument();

    act(() => showAddToHomeBanner());

    expect(banner()).toBeInTheDocument();
  });

  it('關掉後不再顯示', async () => {
    const { unmount } = renderAt();
    await userEvent.click(screen.getByRole('button', { name: text.bannerClose }));
    expect(banner()).not.toBeInTheDocument();

    unmount();
    renderAt();
    expect(banner()).not.toBeInTheDocument();
  });

  it('橫幅在畫面時抬高底部提示條，關掉後還原', async () => {
    renderAt();
    expect(document.documentElement.style.getPropertyValue('--toast-lift')).not.toBe('');

    await userEvent.click(screen.getByRole('button', { name: text.bannerClose }));
    expect(document.documentElement.style.getPropertyValue('--toast-lift')).toBe('');
  });

  it('剛註冊完（已有教學彈窗）時不顯示', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('iPhone');
    render(
      <MemoryRouter initialEntries={[{ pathname: '/', state: { justRegistered: true } }]}>
        <AddToHomeBanner />
      </MemoryRouter>,
    );

    expect(banner()).not.toBeInTheDocument();
  });

  it('電腦、其他頁面、從主畫面開啟時不顯示', () => {
    renderAt('/', 'Macintosh').unmount();
    expect(banner()).not.toBeInTheDocument();
    renderAt('/history').unmount();
    expect(banner()).not.toBeInTheDocument();

    Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
    renderAt();
    expect(banner()).not.toBeInTheDocument();
    Reflect.deleteProperty(navigator, 'standalone');
  });
});
