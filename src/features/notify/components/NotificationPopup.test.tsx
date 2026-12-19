import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { zhTW } from '@/locales/zh-TW';
import type { Notification } from '@/types/api/notifications';

import { notifyApi } from '../api';
import { NotificationPopup } from './NotificationPopup';

const text = zhTW.notify;

// items 傳 null 表示還在載入
function renderPopup(items: Partial<Notification>[] | null, onClose = () => {}) {
  const getNotifications = vi.spyOn(notifyApi, 'getNotifications');
  if (items === null) getNotifications.mockReturnValue(new Promise(() => {}));
  else
    getNotifications.mockResolvedValue({
      items: items as Notification[],
      nextCursor: null,
      unreadCount: items.filter((item) => item.readAt === null).length,
    });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <NotificationPopup onClose={onClose} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('通知視窗', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
  });

  it('只列未讀通知；結尾提示滑到底再往下拉才出現', async () => {
    renderPopup([
      { id: 'a', title: '新的通知', body: '', readAt: null, createdAt: Date.now() },
      { id: 'b', title: '看過的通知', body: '', readAt: Date.now(), createdAt: Date.now() },
    ]);

    expect(await screen.findByText('新的通知')).toBeInTheDocument();
    expect(screen.queryByText('看過的通知')).not.toBeInTheDocument();
    const end = screen.getByText(text.endOfNew);
    expect(end).toHaveClass('invisible');
    // 到底後再往下拉，結尾提示才出現
    fireEvent.wheel(window, { deltaY: 60 });
    expect(end).not.toHaveClass('invisible');
  });

  it('載入中顯示載入動畫', async () => {
    // 一直沒有回應的請求
    renderPopup(null);

    expect(await screen.findByText(zhTW.state.loading)).toBeInTheDocument();
    expect(screen.queryByText(text.endOfNew)).not.toBeInTheDocument();
  });

  it('按「全部標示為已讀」標記全部', async () => {
    const markAll = vi.spyOn(notifyApi, 'markAllRead').mockResolvedValue(undefined);
    renderPopup([{ id: 'a', title: '新的通知', body: '', readAt: null, createdAt: Date.now() }]);
    await screen.findByText('新的通知');

    fireEvent.click(screen.getByRole('button', { name: text.markAllReadPopup }));

    await waitFor(() => expect(markAll).toHaveBeenCalled());
  });

  it('點視窗外的空白處關閉，點視窗裡面不關', async () => {
    const onClose = vi.fn();
    renderPopup([], onClose);
    const dialog = await screen.findByRole('dialog');
    vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 100, 200, 200));

    fireEvent.click(dialog, { clientX: 150, clientY: 150 });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(dialog, { clientX: 20, clientY: 20 });
    expect(onClose).toHaveBeenCalled();
  });

  it('沒有新通知時顯示提醒，全部已讀鈕不能按', async () => {
    renderPopup([]);

    expect(await screen.findByText(text.endOfNew)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: text.markAllReadPopup })).toBeDisabled();
    expect(screen.getByRole('button', { name: text.viewHistory })).toBeInTheDocument();
  });
});
