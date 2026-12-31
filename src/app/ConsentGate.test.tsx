import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { accountApi } from '@/features/user/accountApi';
import { userApi } from '@/features/user/api';
import { consentApi } from '@/features/user/consentApi';
import { ApiError } from '@/lib/apiError';
import { authService, type CurrentUser } from '@/lib/auth';
import { signedInWrapper } from '@/test/consentFixture';
import { currentVersion, type LegalDocument } from '@/types/legal';

import { ConsentGate } from './ConsentGate';

const heading = () => screen.queryByRole('heading', { name: '請確認條款' });
const submit = () => screen.getByRole('button', { name: '同意並繼續' });
const tick = (name: string) => screen.getByRole('checkbox', { name: `我已閱讀並同意${name}` });

beforeEach(() => {
  // 時區等個人資料在這裡用不到
  vi.spyOn(userApi, 'getProfile').mockReturnValue(new Promise(() => undefined));
});
afterEach(() => {
  vi.restoreAllMocks();
});

function renderGate(
  pending: LegalDocument[],
  path = '/history?type=run',
  user: Partial<CurrentUser> = {},
) {
  const { Wrapper } = signedInWrapper(pending, user);
  const page = (
    <ConsentGate>
      <p>原本的頁面</p>
    </ConsentGate>
  );
  const router = createMemoryRouter(
    [
      { path: '/welcome', element: <p>歡迎畫面</p> },
      { path: '*', element: page },
    ],
    { initialEntries: [path] },
  );
  render(
    <Wrapper>
      <RouterProvider router={router} />
    </Wrapper>,
  );
  return router;
}

it('AC-CONS-04 兩份都勾選並同意後，回到原本要去的頁面', async () => {
  const agree = vi.spyOn(consentApi, 'agree').mockResolvedValue({ pendingConsents: ['location'] });
  const user = userEvent.setup();
  const router = renderGate(['privacy', 'terms', 'location']);

  expect(heading()).toBeInTheDocument();
  expect(screen.queryByText('原本的頁面')).not.toBeInTheDocument();
  // 定位資料說明在第一次使用 GPS 時才問
  expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  expect(submit()).toBeDisabled();
  await user.click(tick('隱私權政策'));
  expect(submit()).toBeDisabled();
  await user.click(tick('服務條款'));
  await user.click(submit());

  expect(agree).toHaveBeenCalledWith([
    { document: 'privacy', version: currentVersion('privacy') },
    { document: 'terms', version: currentVersion('terms') },
  ]);
  expect(await screen.findByText('原本的頁面')).toBeInTheDocument();
  expect(router.state.location).toMatchObject({ pathname: '/history', search: '?type=run' });
});

it('AC-CONS-07 只列出需要重新同意的文件', () => {
  renderGate(['privacy']);
  expect(screen.getAllByRole('checkbox')).toEqual([tick('隱私權政策')]);
});

it.each([
  ['AC-CONS-05 都同意過了', []],
  ['AC-CONS-08 只剩定位資料說明', ['location']],
] as [string, LegalDocument[]][])('%s：不顯示同意畫面', (_name, pending) => {
  renderGate(pending);
  expect(screen.getByText('原本的頁面')).toBeInTheDocument();
});

it('還沒建立角色時不擋，由建立角色的勾選處理', () => {
  renderGate(['privacy', 'terms'], '/', { hasProfile: false });
  expect(screen.getByText('原本的頁面')).toBeInTheDocument();
});

it('AC-CONS-09 計時中不擋，離開計時畫面後才顯示', async () => {
  const router = renderGate(['privacy', 'terms'], '/workout/live/run');
  expect(screen.getByText('原本的頁面')).toBeInTheDocument();

  await act(() => router.navigate('/'));
  expect(heading()).toBeInTheDocument();
});

it('AC-CONS-10 條款已經改版時不放行，提示重新整理', async () => {
  vi.spyOn(consentApi, 'agree').mockRejectedValue(new ApiError(409, 'terms_outdated'));
  const user = userEvent.setup();
  renderGate(['terms']);

  await user.click(tick('服務條款'));
  await user.click(submit());

  expect(await screen.findByText('條款已更新，請重新整理後再看一次')).toBeInTheDocument();
  expect(heading()).toBeInTheDocument();
  expect(submit()).toBeEnabled();
});

it('AC-CONS-06 可以登出，回到歡迎畫面', async () => {
  const logout = vi.spyOn(authService, 'logout').mockResolvedValue();
  const user = userEvent.setup();
  renderGate(['privacy', 'terms']);

  await user.click(screen.getByRole('button', { name: '登出' }));
  // 確認視窗裡的「登出」
  await user.click(screen.getAllByRole('button', { name: '登出' }).at(-1)!);

  expect(logout).toHaveBeenCalled();
  expect(await screen.findByText('歡迎畫面')).toBeInTheDocument();
});

it('AC-CONS-06 可以刪除帳號，流程和設定相同', async () => {
  const requestDeletion = vi
    .spyOn(accountApi, 'requestDeletion')
    .mockResolvedValue({ deletionRequestedAt: 0, deletionScheduledAt: 0 });
  const user = userEvent.setup();
  renderGate(['privacy', 'terms']);

  await user.click(screen.getByRole('button', { name: '刪除帳號' }));
  await user.click(screen.getByRole('button', { name: '繼續' }));
  await user.type(screen.getByLabelText('密碼'), 'abcd1234');
  await user.click(screen.getByRole('button', { name: '確認刪除' }));

  expect(requestDeletion).toHaveBeenCalledWith('abcd1234');
  // 已自動登出，不再擋，由 AuthGuard 導向登入頁
  expect(await screen.findByText('原本的頁面')).toBeInTheDocument();
});

it('AC-CONS-06 Google 帳號確認後回到設定頁，在同意畫面仍會申請刪除', async () => {
  const requestDeletion = vi
    .spyOn(accountApi, 'requestDeletion')
    .mockResolvedValue({ deletionRequestedAt: 0, deletionScheduledAt: 0 });
  renderGate(['privacy', 'terms'], '/profile?reauth=delete', { hasPassword: false });

  await vi.waitFor(() => expect(requestDeletion).toHaveBeenCalledTimes(1));
});
