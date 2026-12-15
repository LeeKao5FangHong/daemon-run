import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { formatDate } from '@/lib/formatActivity';
import { fromParts } from '@/lib/taipeiTime';
import { zhTW } from '@/locales/zh-TW';

import { activityApi } from '../api';
import type { ActivitySummary } from '../types';
import { MoodCalendar } from './MoodCalendar';

const at = (day: number, hour: number) =>
  fromParts({ year: 2026, month: 12, day, hour, minute: 0 });

const item = (id: string, startedAt: number, mood: ActivitySummary['mood']) =>
  ({ id, startedAt, mood }) as ActivitySummary;

function renderCalendar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <MoodCalendar onClose={() => {}} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('運動心情日曆', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    cleanup();
  });

  it('有運動的日子放最後一次的心情，翻頁取齊，點了到查詢頁篩選那一天；下個月不能按', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(at(14, 12));
    const get = vi.spyOn(activityApi, 'getActivities').mockImplementation(async ({ cursor }) =>
      cursor === null
        ? {
            items: [item('late', at(3, 20), 'sad'), item('early', at(3, 8), 'happy')],
            nextCursor: 'next',
          }
        : { items: [item('plain', at(1, 8), null)], nextCursor: null },
    );
    renderCalendar();

    const link = await screen.findByRole('link', {
      name: new RegExp(formatDate(at(3, 8)).replaceAll('.', '\\.')),
    });
    expect(link).toHaveAttribute('href', '/history?from=2026-12-03&to=2026-12-03');
    expect(link).toHaveAccessibleName(new RegExp(zhTW.history.mood.sad));
    expect(screen.getAllByRole('link')).toHaveLength(2);
    expect(get).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('button', { name: zhTW.calendar.nextMonth })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: zhTW.calendar.previousMonth }));
    expect(screen.getByLabelText(zhTW.calendar.month(2026, 11))).toBeInTheDocument();
  });
});
