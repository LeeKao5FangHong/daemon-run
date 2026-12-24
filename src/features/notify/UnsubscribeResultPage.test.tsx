import { render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Providers } from '@/app/providers';
import { ApiError } from '@/lib/apiError';
import { zhTW } from '@/locales/zh-TW';

import { notifyApi } from './api';
import { UnsubscribeResultPage } from './index';

const text = zhTW.notify.unsubscribe;

beforeEach(() => {
  vi.restoreAllMocks();
});

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/unsubscribe', element: <UnsubscribeResultPage /> },
      { path: '/notifications/settings', element: <p>通知設定頁</p> },
    ],
    { initialEntries: [path] },
  );
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );
}

describe('退訂結果頁', () => {
  it('AC-NOTI-06 尚未登入點信中的退訂，顯示已退訂與遮罩信箱，只送出一次', async () => {
    let resolve!: (value: { email: string }) => void;
    const unsubscribe = vi
      .spyOn(notifyApi, 'unsubscribe')
      .mockImplementation(() => new Promise((done) => (resolve = done)));

    renderAt('/unsubscribe?token=abc');

    expect(await screen.findByRole('heading', { name: text.processingTitle })).toBeInTheDocument();
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(text.processingDescription);
    resolve({ email: 'so***@example.com' });

    expect(await screen.findByRole('heading', { name: text.doneTitle })).toBeInTheDocument();
    // 同一個播報區換文字，螢幕閱讀器才會念出來
    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent(text.doneTitle);
    expect(screen.getByText(text.doneDescription('so***@example.com'))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: text.goToSettings })).toHaveAttribute(
      'href',
      '/notifications/settings',
    );
    expect(screen.getByRole('link', { name: text.goHome })).toHaveAttribute('href', '/');
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(unsubscribe).toHaveBeenCalledWith('abc');
  });

  it('AC-NOTI-06 已用過或過期的連結顯示連結已失效', async () => {
    vi.spyOn(notifyApi, 'unsubscribe').mockRejectedValue(
      new ApiError(410, 'unsubscribe_link_invalid'),
    );

    renderAt('/unsubscribe?token=used');

    expect(await screen.findByRole('heading', { name: text.invalidTitle })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(text.invalidTitle);
  });

  it('網址沒有 token 時直接顯示連結已失效，不送出', async () => {
    const unsubscribe = vi.spyOn(notifyApi, 'unsubscribe');

    renderAt('/unsubscribe');

    expect(await screen.findByRole('heading', { name: text.invalidTitle })).toBeInTheDocument();
    expect(unsubscribe).not.toHaveBeenCalled();
  });

  it('網路錯誤時可以重試', async () => {
    vi.spyOn(notifyApi, 'unsubscribe').mockRejectedValue(new Error('offline'));

    renderAt('/unsubscribe?token=abc');

    expect(await screen.findByRole('button', { name: zhTW.state.retry })).toBeInTheDocument();
  });
});
