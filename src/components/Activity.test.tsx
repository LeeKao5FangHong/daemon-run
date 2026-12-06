import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { ActivityTag } from './ActivityTag';
import { StatGroup } from './StatGroup';

it('NFR-COM-06 活動類型除了顏色也顯示文字', () => {
  render(<ActivityTag type="ride" />);

  expect(screen.getByText(zhTW.activityType.ride)).toBeInTheDocument();
});

it('沒有資料時顯示「—」而不是 0，也不顯示單位', () => {
  render(<StatGroup stats={[{ label: '距離', value: null, unit: 'km' }]} />);

  expect(screen.getByText(zhTW.stat.empty)).toBeInTheDocument();
  expect(screen.queryByText('km')).not.toBeInTheDocument();
});

it('數值超過三項時分成多張卡，每張最多三項', () => {
  const { container } = render(
    <StatGroup
      stats={[
        { label: 'A', value: '1' },
        { label: 'B', value: '2' },
        { label: 'C', value: '3' },
        { label: 'D', value: '4' },
      ]}
    />,
  );

  const cards = container.querySelectorAll('[data-stat-card]');
  expect(cards).toHaveLength(2);
  expect(cards[0]?.querySelectorAll('[data-stat]')).toHaveLength(3);
  expect(cards[1]?.querySelectorAll('[data-stat]')).toHaveLength(1);
});

it('只有一項時卡片寬度跟著內容，多項時用滿版寬度', () => {
  const single = render(<StatGroup stats={[{ label: 'A', value: '1' }]} />);
  expect(single.container.querySelector('[data-stat-card]')).toHaveClass('w-fit', 'max-w-full');
  single.unmount();

  const double = render(
    <StatGroup
      stats={[
        { label: 'A', value: '1' },
        { label: 'B', value: '2' },
      ]}
    />,
  );
  expect(double.container.querySelector('[data-stat-card]')).not.toHaveClass('w-fit');
});

it('時間與熱量在標籤前顯示圖示，其他數值沒有', () => {
  const { container } = render(
    <StatGroup
      stats={[
        { label: '距離', value: '1' },
        { label: '時間', value: '2', kind: 'time' },
        { label: '熱量', value: '3', kind: 'calories' },
      ]}
    />,
  );

  const icons = [...container.querySelectorAll('[data-stat]')].map(
    (item) => item.querySelectorAll('svg').length,
  );
  expect(icons).toEqual([0, 1, 1]);
});
