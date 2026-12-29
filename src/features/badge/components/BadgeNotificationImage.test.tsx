import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { badgeApi } from '../api';
import type { Badge } from '../types';
import { BadgeNotificationImage } from './BadgeNotificationImage';

// 只看傳進徽章圖的網址
vi.mock('./BadgeIcon', () => ({
  BadgeIcon: ({ src }: { src: string }) => <i data-testid="badge">{src}</i>,
}));

afterEach(cleanup);

const mount = (props: { iconUrl?: string; body?: string }) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BadgeNotificationImage className="size-10" {...props} />
    </QueryClientProvider>,
  );

describe('BadgeNotificationImage', () => {
  it('通知有記圖就直接用', () => {
    vi.spyOn(badgeApi, 'getBadges').mockResolvedValue({ items: [] });
    expect(mount({ iconUrl: '/a.svg' }).getByTestId('badge').textContent).toBe('/a.svg');
  });

  it('舊通知用內文第一個徽章名稱到徽章清單找圖', async () => {
    const items = [
      { name: '跑步 1 公里', iconUrl: '/run-1.svg' },
      { name: '跑步 100 公里', iconUrl: '/run-100.svg' },
    ] as Badge[];
    vi.spyOn(badgeApi, 'getBadges').mockResolvedValue({ items });
    const view = mount({ body: '你獲得了「跑步 1 公里」、「跑步 100 公里」' });
    await waitFor(() => expect(view.getByTestId('badge').textContent).toBe('/run-1.svg'));
  });
});
