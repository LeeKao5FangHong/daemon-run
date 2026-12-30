import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/apiError';
import { isDark } from '@/lib/theme';
import { signedInWrapper } from '@/test/consentFixture';
import type { Profile } from '@/types/api/account';
import { currentVersion } from '@/types/legal';

import { userApi } from '../../api';
import { consentApi } from '../../consentApi';
import { useUnits } from '../../hooks/useUnits';

import { PersonalSettings } from './PersonalSettings';

const PROFILE: Profile = {
  id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
  email: 'ming@example.com',
  nickname: '阿明',
  gender: 'male',
  heightCm: 172,
  weightKg: 70,
  timezone: 'Asia/Taipei',
  unitSystem: 'metric',
  defaultActivityType: 'walk',
  dailyGoalMinutes: null,
  weeklyGoalCount: 1,
  pendingDailyGoal: null,
  pendingWeeklyGoal: null,
  isFirstDailyGoal: true,
  isFirstWeeklyGoal: true,
  deletionRequestedAt: null,
};

beforeEach(() => {
  vi.spyOn(userApi, 'getProfile').mockResolvedValue(PROFILE);
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

// 站上其他用 useUnits 顯示距離的畫面
function DistanceProbe() {
  const distance = useUnits().formatDistance(5000);
  return <p data-testid="distance">{distance?.unit}</p>;
}

function renderSettings() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <PersonalSettings />
      <DistanceProbe />
    </QueryClientProvider>,
  );
}

function mockUpdate() {
  return vi
    .spyOn(userApi, 'updateProfile')
    .mockImplementation((changes) => Promise.resolve({ ...PROFILE, ...changes }));
}

it('分成「音效設定」「畫面」「其他」三區，每個設定放在對的區塊', async () => {
  renderSettings();
  await screen.findByRole('group', { name: '單位' });

  const inSection = (name: string) => within(screen.getByRole('region', { name }));
  expect(inSection('音效設定').getByRole('slider', { name: '主音量' })).toBeInTheDocument();
  expect(inSection('音效設定').getByRole('slider', { name: '背景音樂' })).toBeInTheDocument();
  expect(inSection('音效設定').getByRole('slider', { name: '音效' })).toBeInTheDocument();
  expect(inSection('畫面').getByRole('switch', { name: '播放動畫' })).toBeInTheDocument();
  expect(inSection('畫面').getByRole('switch', { name: '深色模式' })).toBeInTheDocument();
  expect(inSection('其他').getByRole('switch', { name: '運動時使用 GPS' })).toBeInTheDocument();
  expect(
    inSection('其他').getByRole('switch', { name: '自動打開建立紀錄的更多選項' }),
  ).toBeInTheDocument();
  expect(inSection('其他').getByRole('group', { name: '單位' })).toBeInTheDocument();
  expect(inSection('其他').getByRole('group', { name: '預設活動類型' })).toBeInTheDocument();
  // 順序：音效設定、畫面、其他
  expect(
    screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent),
  ).toEqual(['音效設定', '畫面', '其他']);
});

it('「深色模式」開關：打開後記在這個瀏覽器，重新載入頁面仍是開啟', async () => {
  const first = renderSettings();
  const night = () => screen.getByRole('switch', { name: '深色模式' });
  expect(night()).not.toBeChecked();

  await userEvent.click(night());
  expect(night()).toBeChecked();
  expect(localStorage.getItem('daemon-run:theme')).toBe('dark');
  expect(document.documentElement.dataset.theme).toBe('dark');

  first.unmount();
  renderSettings();
  expect(isDark()).toBe(true);
  expect(night()).toBeChecked();

  await userEvent.click(night());
  expect(night()).not.toBeChecked();
  expect(localStorage.getItem('daemon-run:theme')).toBe('light');
});

it('「運動時使用 GPS」開關：關掉後記在這個瀏覽器', async () => {
  renderSettings();
  const gps = () => screen.getByRole('switch', { name: '運動時使用 GPS' });
  expect(gps()).toBeChecked();

  await userEvent.click(gps());
  expect(gps()).not.toBeChecked();
  expect(localStorage.getItem('daemon-run:gps')).toBe('off');
});

it('「自動打開建立紀錄的更多選項」預設開啟，關掉後記在這個瀏覽器', async () => {
  renderSettings();
  const autoOpen = () => screen.getByRole('switch', { name: '自動打開建立紀錄的更多選項' });
  expect(autoOpen()).toBeChecked();

  await userEvent.click(autoOpen());
  expect(autoOpen()).not.toBeChecked();
  expect(localStorage.getItem('daemon-run:record-more-open')).toBe('off');
});

it('瀏覽器封鎖定位時開關顯示為關，並說明如何開啟', async () => {
  const status = {
    state: 'denied',
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  };
  Object.defineProperty(navigator, 'permissions', {
    configurable: true,
    value: { query: () => Promise.resolve(status) },
  });
  renderSettings();

  expect(await screen.findByText(/定位已被瀏覽器封鎖/)).toBeInTheDocument();
  expect(screen.getByRole('switch', { name: '運動時使用 GPS' })).not.toBeChecked();
  Reflect.deleteProperty(navigator, 'permissions');
});

it('GPS 開著時「一律不／詢問」停用；關掉後可選，記在這個瀏覽器', async () => {
  renderSettings();
  const never = () => screen.getByRole('button', { name: '一律不' });
  expect(never()).toBeDisabled();

  await userEvent.click(screen.getByRole('switch', { name: '運動時使用 GPS' }));
  await userEvent.click(never());
  expect(never()).toHaveAttribute('aria-pressed', 'true');
  expect(localStorage.getItem('daemon-run:gps-never-ask')).toBe('true');
});

it('AC-PROF-16 GPS 開關重新打開後，切換回到預設的「詢問」', async () => {
  renderSettings();
  const gps = () => screen.getByRole('switch', { name: '運動時使用 GPS' });

  await userEvent.click(gps());
  await userEvent.click(screen.getByRole('button', { name: '一律不' }));
  await userEvent.click(gps());
  await userEvent.click(gps());
  expect(screen.getByRole('button', { name: '詢問' })).toHaveAttribute('aria-pressed', 'true');
});

it('AC-PROF-04 切換為英制後只更新 unitSystem，距離改顯示 mi', async () => {
  const update = mockUpdate();
  renderSettings();

  await waitFor(() => expect(screen.getByTestId('distance')).toHaveTextContent(/km/));
  await userEvent.click(await screen.findByRole('radio', { name: '英制' }));

  expect(update).toHaveBeenCalledWith({ unitSystem: 'imperial' });
  await waitFor(() => expect(screen.getByTestId('distance')).toHaveTextContent(/mi/));
  expect(screen.getByRole('radio', { name: '英制' })).toBeChecked();
});

it('FR-PROF-05 預設活動類型改為跑步並儲存', async () => {
  const update = mockUpdate();
  renderSettings();

  expect(await screen.findByRole('radio', { name: '健走' })).toBeChecked();
  await userEvent.click(screen.getByRole('radio', { name: '跑步' }));

  expect(update).toHaveBeenCalledWith({ defaultActivityType: 'run' });
  await waitFor(() => expect(screen.getByRole('radio', { name: '跑步' })).toBeChecked());
});

it('NFR-COM-08 儲存失敗時提示，選項回到原本的值', async () => {
  vi.spyOn(userApi, 'updateProfile').mockRejectedValue(new ApiError(500, 'unknown'));
  renderSettings();

  await userEvent.click(await screen.findByRole('radio', { name: '英制' }));

  expect(await screen.findByText('儲存失敗，請稍後再試')).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: '公制' })).toBeChecked();
});

it('NFR-COM-08 載入失敗顯示重試按鈕，按下後重新讀取', async () => {
  const getProfile = vi
    .spyOn(userApi, 'getProfile')
    .mockRejectedValueOnce(new ApiError(0, 'network'))
    .mockResolvedValue(PROFILE);
  renderSettings();

  await userEvent.click(await screen.findByRole('button', { name: '重試' }));

  expect(await screen.findByRole('radio', { name: '公制' })).toBeChecked();
  expect(getProfile).toHaveBeenCalledTimes(2);
});

describe('定位資料同意（FR-PROF-09）', () => {
  const gps = () => screen.getByRole('switch', { name: '運動時使用 GPS' });
  const dialog = () => screen.queryByRole('dialog', { name: '定位資料說明' });
  const agreeButton = () => within(dialog()!).getByRole('button', { name: '同意' });
  const getCurrentPosition = vi.fn();

  function renderSignedIn(state: PermissionState, isAgreed = false) {
    const status = {
      state,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    };
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      value: { query: () => Promise.resolve(status) },
    });
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    });
    const { Wrapper } = signedInWrapper(isAgreed ? [] : ['location']);
    return render(<PersonalSettings />, { wrapper: Wrapper });
  }

  beforeEach(() => {
    getCurrentPosition.mockReset();
  });
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'permissions');
    Reflect.deleteProperty(navigator, 'geolocation');
  });

  it('AC-PROF-13 開關原本為關；同意後才由瀏覽器詢問權限，允許後為開', async () => {
    const agree = vi.spyOn(consentApi, 'agree').mockResolvedValue({ pendingConsents: [] });
    getCurrentPosition.mockImplementation((onSuccess: () => void) => onSuccess());
    const user = userEvent.setup();
    renderSignedIn('prompt');
    expect(gps()).not.toBeChecked();

    await user.click(gps());
    await waitFor(() => expect(agreeButton()).toBeEnabled());
    expect(getCurrentPosition).not.toHaveBeenCalled();
    await user.click(agreeButton());

    await waitFor(() => expect(gps()).toBeChecked());
    expect(agree).toHaveBeenCalledWith([
      { document: 'location', version: currentVersion('location') },
    ]);
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(dialog()).not.toBeInTheDocument();
  });

  it('AC-PROF-14 瀏覽器已允許但按「不同意」：維持關閉，沒有讀定位也沒有同意紀錄', async () => {
    const agree = vi.spyOn(consentApi, 'agree');
    const user = userEvent.setup();
    renderSignedIn('granted');

    await user.click(gps());
    await user.click(within(dialog()!).getByRole('button', { name: '不同意' }));

    expect(dialog()).not.toBeInTheDocument();
    expect(gps()).not.toBeChecked();
    expect(localStorage.getItem('daemon-run:gps')).toBe('off');
    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(agree).not.toHaveBeenCalled();
  });

  it('AC-PROF-15 同意過：關閉再打開不再跳出彈窗', async () => {
    const user = userEvent.setup();
    renderSignedIn('granted', true);
    await waitFor(() => expect(gps()).toBeChecked());

    await user.click(gps());
    expect(gps()).not.toBeChecked();
    await user.click(gps());
    expect(gps()).toBeChecked();
    expect(dialog()).not.toBeInTheDocument();
  });

  it('AC-CONS-13 GPS 開關旁可以重看定位資料說明', async () => {
    const user = userEvent.setup();
    renderSignedIn('granted', true);
    await user.click(screen.getByRole('button', { name: '定位資料說明' }));
    expect(
      await within(dialog()!).findByRole('heading', { name: '什麼時候讀取' }),
    ).toBeInTheDocument();
  });
});
