import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useParams } from 'react-router';
import { describe, expect, it } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { ActivitySelectPage } from './ActivitySelectPage';

function LiveMarker() {
  return <p>{`計時頁 ${useParams().activityType}`}</p>;
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/workout/select']}>
      <Routes>
        <Route path="/workout/select" element={<ActivitySelectPage />} />
        <Route path="/workout/live/:activityType" element={<LiveMarker />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('選擇運動頁', () => {
  it('依序列出跑步、自行車、健走，各有一句說明', () => {
    renderPage();

    const cards = screen.getAllByRole('link');
    expect(cards.map((card) => card.getAttribute('href'))).toEqual([
      '/workout/live/run',
      '/workout/live/ride',
      '/workout/live/walk',
    ]);
    expect(cards[1]).toHaveTextContent(
      `${zhTW.activityType.ride}${zhTW.workout.descriptions.ride}`,
    );
  });

  it.each(['run', 'ride', 'walk'] as const)('點 %s 進入它的計時頁', async (type) => {
    renderPage();

    await userEvent.click(screen.getByRole('link', { name: new RegExp(zhTW.activityType[type]) }));
    expect(screen.getByText(`計時頁 ${type}`)).toBeInTheDocument();
  });

  it('可以用鍵盤選擇', async () => {
    renderPage();

    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByText('計時頁 run')).toBeInTheDocument();
  });
});
