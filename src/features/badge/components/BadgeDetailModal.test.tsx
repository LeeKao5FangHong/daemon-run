import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { Badge } from '../types';

import { BadgeDetailModal } from './BadgeDetailModal';

const BADGE: Badge = {
  id: 'badge-1',
  name: '聖誕節',
  description: '聖誕節當天運動',
  iconUrl: 'badge.svg',
  category: 'limited',
  group: 'other',
  earnedAt: null,
  progress: null,
  target: null,
  unit: null,
  activityType: null,
};

describe('BadgeDetailModal', () => {
  it('沒有門檻的徽章不顯示目前與目標', () => {
    render(<BadgeDetailModal badge={BADGE} onClose={() => {}} />);

    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.queryByText(/ \/ /)).not.toBeInTheDocument();
  });
});
