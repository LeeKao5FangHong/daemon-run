import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { Notification } from '@/types/api/notifications';

import { NotificationItem } from './NotificationItem';

// 頭像要連到造型資料，這裡只確認有放頭像、拿到對的造型
vi.mock('@/features/friend', () => ({
  FriendAvatar: ({ look }: { look: { colorId: string } }) => (
    <span data-testid="friend-avatar">{look.colorId}</span>
  ),
}));

const base: Notification = {
  id: 'n1',
  type: 'personal_record',
  title: '標題',
  body: '內文',
  link: null,
  createdAt: Date.now(),
  readAt: null,
  fromLook: null,
};

const renderItem = (override: Partial<Notification>) =>
  render(<NotificationItem notification={{ ...base, ...override }} onOpen={() => undefined} />);

describe('通知卡片左側圖示', () => {
  it('好友催運動：顯示好友頭像', async () => {
    renderItem({
      type: 'friend_nudge',
      fromLook: { colorId: 'sky', faceId: null, hatId: null, accessoryId: null },
    });
    expect(await screen.findByTestId('friend-avatar')).toHaveTextContent('sky');
  });

  it('好友催運動但沒有造型資料（舊通知）：不放圖示', () => {
    const { container } = renderItem({ type: 'friend_nudge' });
    expect(screen.queryByTestId('friend-avatar')).not.toBeInTheDocument();
    expect(container.querySelector('svg')).toBeNull();
  });

  it('獲得徽章：顯示徽章圖示', () => {
    const { container } = renderItem({ type: 'badge_earned' });
    expect(container.querySelector('svg')).not.toBeNull();
  });

  it.each([
    ['你的帳號在 10:00 於 iPhone・Safari 登入。', 'rect[width="10"]'],
    ['你的帳號在 10:00 於 Android・Chrome 登入。', 'rect[width="10"]'],
    ['你的帳號在 10:00 於 Windows・Chrome 登入。', 'rect[width="18"]'],
    ['你的帳號在 10:00 於 macOS・Safari 登入。', 'rect[width="18"]'],
  ])('新裝置登入「%s」：手機是直的長方形、電腦是橫的', (body, selector) => {
    const { container } = renderItem({ type: 'account_security', title: '新裝置登入', body });
    expect(container.querySelector(selector)).not.toBeNull();
  });

  it('密碼變更等其他帳號安全通知：不放圖示', () => {
    const { container } = renderItem({ type: 'account_security', title: '密碼已變更' });
    expect(container.querySelector('svg')).toBeNull();
  });
});
