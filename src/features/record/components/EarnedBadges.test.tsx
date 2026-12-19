import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, it } from 'vitest';

import type { Badge } from '@/features/badge';

import { EarnedBadges } from './EarnedBadges';

const badge = (id: string, name: string): Badge => ({
  id,
  name,
  description: `${name}的取得條件`,
  iconUrl: `${id}.svg`,
  category: 'count',
  group: 'record',
  earnedAt: 1,
  progress: 1,
  target: 1,
  unit: 'times',
  activityType: null,
});

const show = (badges: Badge[]) =>
  render(
    <MemoryRouter>
      <EarnedBadges badges={badges} className="" />
    </MemoryRouter>,
  );

it('一枚徽章顯示它的名稱與取得條件', () => {
  show([badge('first-run', '第一次跑步')]);

  expect(screen.getByText('第一次跑步')).toBeInTheDocument();
  expect(screen.getByText('第一次跑步的取得條件')).toBeInTheDocument();
});

it('多枚徽章顯示數量、各枚名稱與圖示', () => {
  const { container } = show([badge('a', '甲'), badge('b', '乙'), badge('c', '丙')]);

  expect(screen.getByText('已獲得 3 個徽章')).toBeInTheDocument();
  expect(screen.getByText('甲、乙、丙')).toBeInTheDocument();
  expect(container.querySelectorAll('img')).toHaveLength(3);
  // 最前面那枚不加白色薄層
  expect(screen.getAllByTestId('pin-veil')).toHaveLength(2);
});

it('沒有徽章時不顯示', () => {
  const { container } = show([]);

  expect(container).toBeEmptyDOMElement();
});
