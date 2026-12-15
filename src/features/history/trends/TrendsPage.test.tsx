import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { trendsApi } from './api';
import { TrendsPage } from './TrendsPage';

const text = zhTW.trends;

const totals = (kcal: number, activityCount: number) => ({
  from: '2026-12-07',
  to: '2026-12-13',
  kcal,
  movingSec: activityCount * 1800,
  activityCount,
  activeDays: activityCount,
  distanceMByType: { run: activityCount * 5000 },
  activityCountByType: { run: activityCount },
});

beforeEach(() => {
  // 2026-12-09（週三）中午，台灣時間
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-09T04:00:00Z'));
  // Recharts 需要 ResizeObserver，jsdom 沒有
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(trendsApi, 'getProfile').mockResolvedValue({
    timezone: 'Asia/Taipei',
    unitSystem: 'metric',
  });
  vi.spyOn(trendsApi, 'getSummary').mockResolvedValue({
    current: totals(720, 3),
    previous: totals(480, 2),
  });
  vi.spyOn(trendsApi, 'getWeeklyKcal').mockResolvedValue({
    weeks: [
      { weekStart: '2026-11-30', kcalByType: { walk: 100 }, totalKcal: 100 },
      { weekStart: '2026-12-07', kcalByType: { walk: 129, run: 240 }, totalKcal: 369 },
    ],
  });
  vi.spyOn(trendsApi, 'getPersonalRecords').mockResolvedValue({
    longestDistance: { activityId: 'a', value: 12000 },
    longestDuration: { activityId: 'a', value: 5520 },
    largestAscent: null,
    fastest5kRun: { activityId: 'a', value: 1800 },
    currentStreakWeeks: 0,
    longestStreakWeeks: 4,
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <TrendsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const section = async (name: string) =>
  within(await screen.findByRole('region', { name }, { timeout: 4000 }));

describe('趨勢頁', () => {
  it('AC-TRD-01 顯示本週總量，並標出與上週的增減', async () => {
    renderPage();
    const kcal = await section(text.metrics.kcal);

    expect(kcal.getByText('720')).toBeInTheDocument();
    expect(kcal.getByText(text.change('week', '+240 kcal'))).toBeInTheDocument();
    expect(trendsApi.getSummary).toHaveBeenCalledWith({ period: 'week', anchorDate: '2026-12-09' });
  });

  it('AC-TRD-02 切換到月，以本月計算並與上月比較；可往前一期', async () => {
    renderPage();
    await section(text.metrics.kcal);

    await userEvent.click(screen.getByRole('radio', { name: text.periods.month }));

    expect(await screen.findByText(text.change('month', '+240 kcal'))).toBeInTheDocument();
    expect(trendsApi.getSummary).toHaveBeenCalledWith({
      period: 'month',
      anchorDate: '2026-12-09',
    });

    await userEvent.click(screen.getByRole('button', { name: text.previous('month') }));
    await waitFor(() =>
      expect(trendsApi.getSummary).toHaveBeenCalledWith({
        period: 'month',
        anchorDate: '2026-11-01',
      }),
    );
  });

  it('切換到年，以本年 1 月 1 日為起點查詢；可往前一年', async () => {
    renderPage();
    await section(text.metrics.kcal);

    await userEvent.click(screen.getByRole('radio', { name: text.periods.year }));
    await waitFor(() =>
      expect(trendsApi.getSummary).toHaveBeenCalledWith({
        period: 'year',
        anchorDate: '2026-12-09',
      }),
    );

    await userEvent.click(screen.getByRole('button', { name: text.previous('year') }));
    await waitFor(() =>
      expect(trendsApi.getSummary).toHaveBeenCalledWith({
        period: 'year',
        anchorDate: '2025-01-01',
      }),
    );
  });

  it('AC-TRD-03 點選某一週顯示各類型熱量與合計', async () => {
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: text.week('11/30') }));

    const detail = within(screen.getByRole('status'));
    expect(detail.getByText(`${zhTW.activityType.walk} 100 kcal`)).toBeInTheDocument();
    expect(detail.getByText(text.weekTotal(100))).toBeInTheDocument();
    expect(trendsApi.getWeeklyKcal).toHaveBeenCalledWith({ from: '2026-10-21', to: '2026-12-09' });
  });

  it('AC-TRD-06 AC-TRD-07 顯示目前與最長持續週數；沒有資料的紀錄顯示「—」', async () => {
    renderPage();

    const streak = await section(text.streak);
    expect(streak.getByText(text.weeks(0))).toBeInTheDocument();
    const records = await section(text.records);
    expect(records.getByText(text.weeks(4))).toBeInTheDocument();
    expect(records.getByText('12.00 km')).toBeInTheDocument();
    expect(records.getByText('30:00')).toBeInTheDocument();
    expect(records.getByText('—')).toBeInTheDocument();
  });

  it('AC-TRD-06 手機版卡片與桌機版圓環都顯示目前持續週數', async () => {
    const records = await trendsApi.getPersonalRecords();
    vi.mocked(trendsApi.getPersonalRecords).mockResolvedValue({
      ...records,
      currentStreakWeeks: 4,
    });
    renderPage();
    await section(text.records);

    // 測試環境不套用版面樣式，兩種版面同時存在
    const streaks = await screen.findAllByRole('region', { name: text.streak });
    expect(streaks).toHaveLength(2);
    for (const streak of streaks) {
      expect(within(streak).getByText(text.weeks(4))).toBeInTheDocument();
    }
  });

  it('AC-TRD-01 本期較少或相同時標出減少與持平', async () => {
    vi.mocked(trendsApi.getSummary).mockResolvedValue({
      current: totals(480, 2),
      previous: { ...totals(720, 2), movingSec: 3600 },
    });
    renderPage();

    const kcal = await section(text.metrics.kcal);
    expect(kcal.getByText(text.change('week', '-240 kcal'))).toBeInTheDocument();
    const count = await section(text.metrics.count);
    expect(count.getByText(text.same('week'))).toBeInTheDocument();
  });

  it('NFR-COM-10 英制單位以英里與英尺顯示個人紀錄', async () => {
    vi.mocked(trendsApi.getProfile).mockResolvedValue({
      timezone: 'Asia/Taipei',
      unitSystem: 'imperial',
    });
    const records = await trendsApi.getPersonalRecords();
    vi.mocked(trendsApi.getPersonalRecords).mockResolvedValue({
      ...records,
      largestAscent: { activityId: 'a', value: 100 },
    });
    renderPage();

    const list = await section(text.records);
    expect(await list.findByText('7.46 mi')).toBeInTheDocument();
    expect(list.getByText('328 ft')).toBeInTheDocument();
  });

  it('切換運動類型後只顯示該類型的距離與熱量', async () => {
    renderPage();
    const chart = await section(text.weeklyKcal);
    expect(screen.getByText(text.metrics.kcal)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: zhTW.activityType.run }));

    expect(screen.queryByText(text.metrics.kcal)).not.toBeInTheDocument();
    expect(screen.getByText(text.countLine(3))).toBeInTheDocument();
    expect(screen.getByText(text.distanceOf(zhTW.activityType.run))).toBeInTheDocument();
    expect(screen.queryByText(text.distanceOf(zhTW.activityType.walk))).not.toBeInTheDocument();
    expect(chart.getByText(text.weekTotal(240))).toBeInTheDocument();
    expect(chart.queryByText(new RegExp(`^${zhTW.activityType.walk} `))).not.toBeInTheDocument();
  });

  it('載入中顯示載入狀態', async () => {
    vi.mocked(trendsApi.getSummary).mockReturnValue(new Promise(() => {}));
    renderPage();

    // 超過 300 ms 才顯示（NFR-COM-08）
    expect(await screen.findByText(zhTW.state.loading)).toBeInTheDocument();
  });

  it('NFR-TRD-02 以使用者時區的日期查詢', async () => {
    // UTC 是 12/09 晚上，台灣時間已是 12/10
    vi.setSystemTime(new Date('2026-12-09T20:00:00Z'));
    renderPage();
    await section(text.metrics.kcal);

    expect(trendsApi.getSummary).toHaveBeenCalledWith({ period: 'week', anchorDate: '2026-12-10' });
  });

  it('AC-TRD-01 載入失敗可以重試', async () => {
    vi.mocked(trendsApi.getSummary).mockRejectedValueOnce(new Error('x'));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: zhTW.state.retry }));

    expect(await section(text.metrics.kcal)).toBeDefined();
  });
});
