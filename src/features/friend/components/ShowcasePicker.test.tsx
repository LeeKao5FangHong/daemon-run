import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { zhTW } from '@/locales/zh-TW';
import { MAX_SHOWCASE_BADGES, type ProfileDisplay } from '@/types/api/friends';

import { ShowcasePicker } from './ShowcasePicker';

const earned = (id: string, name: string, earnedAt: number | null, category = 'count') => ({
  id,
  name,
  description: '',
  iconUrl: `/badges/${id}.svg`,
  category,
  group: 'sport',
  earnedAt,
  progress: null,
  target: null,
  unit: null,
  activityType: null,
});

const items = [
  ...['a', 'b', 'c', 'd', 'e', 'f'].map((id, index) => earned(id, `徽章${id}`, 1000 + index)),
  earned('x', '還沒取得', null),
];

vi.mock('@/features/badge', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useBadges: () => ({ data: { items } }),
}));

const text = zhTW.friend.status;

const display = (showcaseBadgeIds: string[]): ProfileDisplay => ({
  activityType: 'run',
  period: 'day',
  showcaseBadgeIds,
  items: [],
});

function renderPicker(ids: string[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ShowcasePicker display={display(ids)} onClose={() => undefined} />
    </QueryClientProvider>,
  );
}

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('徽章展示選擇（至多 5 枚、只列已取得）', () => {
  it('只列出已取得的徽章', () => {
    renderPicker([]);
    expect(screen.getAllByRole('button', { name: /^展示徽章：/ })).toHaveLength(6);
    expect(screen.queryByRole('button', { name: text.showcasePick('還沒取得') })).toBeNull();
  });

  it('可以選滿 5 枚，第 6 枚點不下去，取消一枚後又能選', async () => {
    const user = userEvent.setup();
    renderPicker([]);
    for (const id of ['a', 'b', 'c', 'd', 'e']) {
      await user.click(screen.getByRole('button', { name: text.showcasePick(`徽章${id}`) }));
    }
    expect(screen.getByText(text.showcaseHint(5, MAX_SHOWCASE_BADGES))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: text.showcasePick('徽章f') })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: text.showcasePick('徽章a') }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: text.showcasePick('徽章f') })).toBeEnabled(),
    );
  });

  it('舊資料裡沒取得的徽章不佔名額，仍可選滿 5 枚', async () => {
    const user = userEvent.setup();
    renderPicker(['x', 'a', 'b', 'c', 'd']);
    expect(screen.getByText(text.showcaseHint(4, MAX_SHOWCASE_BADGES))).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: text.showcasePick('徽章e') }));
    expect(screen.getByText(text.showcaseHint(5, MAX_SHOWCASE_BADGES))).toBeInTheDocument();
  });
});
