import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { WorkoutResult } from './WorkoutResult';

const copy = zhTW.workout;
const START = Date.parse('2026-12-10T02:00:00Z');
const overlay = () =>
  screen.queryByRole('dialog', { name: new RegExp(`^${zhTW.badge.earnedOverlay.label}`) });
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

function renderResult(earnedBadgeIds?: string[]) {
  const router = createMemoryRouter(
    [
      {
        path: '/result',
        element: (
          <WorkoutResult
            activityType="run"
            startedAt={START}
            endedAt={START + 1_500_000}
            durationSec={1500}
            earnedBadgeIds={earnedBadgeIds}
          />
        ),
      },
      { path: '/badges', element: <p>徽章頁</p> },
    ],
    { initialEntries: ['/result'] },
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

// 依序等：徽章資料載入、開場 2 秒、徽章停到中間 1.2 秒（分開等，畫面更新後才會開始下一個計時）
async function toFirstBadge() {
  await wait(100);
  await wait(2000);
  await wait(1300);
}

// 多枚徽章時一次只換下一批，按到動畫關掉為止
async function dismiss() {
  for (let i = 0; i < 5 && overlay(); i += 1) {
    fireEvent.keyDown(document, { key: 'Escape' });
    await wait(5000);
  }
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('結算頁的新徽章', () => {
  it('AC-BADGE-02 依序播放回應裡的兩枚徽章，並列出名稱與徽章頁連結', async () => {
    renderResult(['run-100km', 'calories-300']);
    await toFirstBadge();
    expect(overlay()).toHaveAccessibleName(/跑步 100 公里/);

    fireEvent.keyDown(document, { key: 'Escape' });
    await wait(1300);
    expect(overlay()).toHaveAccessibleName(/累計 300 大卡/);

    await dismiss();
    expect(screen.getByText('已獲得 2 個徽章')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: copy.viewBadge })).toHaveAttribute('href', '/badges');
  });

  it('這次沒有取得徽章時不播動畫，也沒有新徽章區塊', async () => {
    renderResult();
    await wait(5000);

    expect(screen.getByText(copy.resultTitle)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText(copy.newBadge)).not.toBeInTheDocument();
  });

  it('看徽章再返回：回到同一張結算頁，不重播獲得動畫', async () => {
    const router = renderResult(['first-run']);
    await toFirstBadge();
    expect(overlay()).toBeInTheDocument();
    await dismiss();

    await act(async () => fireEvent.click(screen.getByRole('link', { name: copy.viewBadge })));
    expect(screen.getByText('徽章頁')).toBeInTheDocument();
    await act(() => router.navigate(-1));
    await wait(5000);

    expect(screen.getByText(copy.resultTitle)).toBeInTheDocument();
    expect(overlay()).not.toBeInTheDocument();
  });
});
