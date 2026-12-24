import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { getToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { activityApi } from '../api';
import type { ActivitySummary } from '../types';
import { HistoryPage } from './HistoryPage';

function deletedRecord(overrides: Partial<ActivitySummary> = {}): ActivitySummary {
  return {
    id: 'a1',
    type: 'run',
    startedAt: Date.parse('2026-12-01T00:00:00Z'),
    endedAt: Date.parse('2026-12-01T00:30:00Z'),
    movingSec: 1800,
    localDate: '2026-12-01',
    distanceM: 4800,
    avgSpeedMps: 2.5,
    kcal: 200,
    isHidden: false,
    title: '晨跑',
    mood: null,
    remainingDays: 23,
    ...overrides,
  };
}

const at = (day: string) => ({
  startedAt: Date.parse(`${day}T01:00:00Z`),
  endedAt: Date.parse(`${day}T02:00:00Z`),
});

function renderPage() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={['/history/deleted']}>
        <Routes>
          <Route path="/history/deleted" element={<HistoryPage isDeletedView />} />
          <Route path="/history" element={<p>運動紀錄列表</p>} />
          <Route path="/history/:activityId" element={<p>詳情頁</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  vi.restoreAllMocks();
});

describe('最近刪除（運動紀錄列表的版面）', () => {
  it('AC-EDIT-06 只查最近刪除的紀錄，顯示剩餘天數，沒有「建立」只有「選取」，也不連到詳情', async () => {
    const list = vi
      .spyOn(activityApi, 'getActivities')
      .mockResolvedValue({ items: [deletedRecord()], nextCursor: null });
    renderPage();

    expect(await screen.findByText('晨跑')).toBeInTheDocument();
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ deleted: true }));
    expect(screen.getByRole('heading', { name: zhTW.history.recentlyDeleted })).toBeInTheDocument();
    expect(screen.getByText(zhTW.history.remainingDays(23))).toBeInTheDocument();
    expect(screen.getByText('23 天後自動刪除')).toHaveClass('text-[#8f1d1d]');
    expect(screen.queryByText(zhTW.history.detail)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: zhTW.history.create })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: zhTW.history.select })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /晨跑/ })).not.toBeInTheDocument();
  });

  it('AC-EDIT-06 按「選取」後的動作是「還原」，還原後離開選取並提示', async () => {
    const list = vi
      .spyOn(activityApi, 'getActivities')
      .mockResolvedValue({ items: [deletedRecord()], nextCursor: null });
    const restore = vi.spyOn(activityApi, 'restoreActivities').mockResolvedValue();
    renderPage();
    await screen.findByText('晨跑');

    await userEvent.click(screen.getByRole('button', { name: zhTW.history.select }));
    expect(screen.queryByRole('button', { name: zhTW.history.delete })).not.toBeInTheDocument();
    const restoreButton = screen.getByRole('button', {
      name: new RegExp(`^${zhTW.history.restore}`),
    });
    expect(restoreButton).toBeDisabled();

    await userEvent.click(
      screen.getByRole('button', { name: new RegExp(`^${zhTW.history.selectRecord('晨跑')}`) }),
    );
    expect(restoreButton).toHaveTextContent(`${zhTW.history.restore} (1)`);
    list.mockResolvedValue({ items: [], nextCursor: null });
    await userEvent.click(restoreButton);

    expect(restore).toHaveBeenCalledWith(['a1']);
    expect(await screen.findByText(zhTW.history.deletedEmptyTitle)).toBeInTheDocument();
    expect(getToast()).toBe(zhTW.history.restored);
    expect(screen.getByRole('button', { name: zhTW.history.select })).toBeInTheDocument();
  });

  it('AC-HIST-17 最近刪除也依日期分區：今天、昨天、日期', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-10T04:00:00Z') });
    vi.spyOn(activityApi, 'getActivities').mockResolvedValue({
      items: [
        deletedRecord({ id: 'a', ...at('2026-12-10') }),
        deletedRecord({ id: 'b', ...at('2026-12-09') }),
        deletedRecord({ id: 'c', ...at('2026-12-05') }),
      ],
      nextCursor: null,
    });
    renderPage();
    await screen.findAllByText('晨跑');

    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      zhTW.history.today,
      zhTW.history.yesterday,
      '2026.12.05',
    ]);
  });

  it('AC-EDIT-07 沒有可還原的紀錄時顯示空白狀態，不提供新增', async () => {
    vi.spyOn(activityApi, 'getActivities').mockResolvedValue({ items: [], nextCursor: null });
    renderPage();

    expect(await screen.findByText(zhTW.history.deletedEmptyTitle)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: zhTW.history.add })).not.toBeInTheDocument();
  });

  it('返回回到運動紀錄', async () => {
    vi.spyOn(activityApi, 'getActivities').mockResolvedValue({ items: [], nextCursor: null });
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: zhTW.nav.back }));
    expect(screen.getByText('運動紀錄列表')).toBeInTheDocument();
  });
});
