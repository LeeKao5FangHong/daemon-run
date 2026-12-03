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
