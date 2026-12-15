import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AuthContext, type AuthContextValue } from '@/features/user/authContext';
import { zhTW } from '@/locales/zh-TW';

import { LogoutDialog } from './LogoutDialog';

const text = zhTW.auth.logout;

function renderDialog() {
  const logout = vi.fn().mockResolvedValue(undefined);
  const onClose = vi.fn();
  const router = createMemoryRouter(
    [
      { path: '/', element: <LogoutDialog onClose={onClose} /> },
      { path: '/welcome', element: <p>歡迎畫面</p> },
    ],
    { initialEntries: ['/'] },
  );
  render(
    <AuthContext value={{ logout } as unknown as AuthContextValue}>
      <RouterProvider router={router} />
    </AuthContext>,
  );
  return { logout, onClose };
}

describe('登出確認視窗', () => {
  afterEach(cleanup);

  it('取消時不登出', () => {
    const { logout, onClose } = renderDialog();
    fireEvent.click(screen.getByRole('button', { name: text.cancel }));
    expect(onClose).toHaveBeenCalled();
    expect(logout).not.toHaveBeenCalled();
  });

  it('確認後登出並到歡迎畫面', async () => {
    const { logout } = renderDialog();
    fireEvent.click(screen.getByRole('button', { name: text.label }));
    expect(await screen.findByText('歡迎畫面')).toBeInTheDocument();
    expect(logout).toHaveBeenCalled();
  });
});
