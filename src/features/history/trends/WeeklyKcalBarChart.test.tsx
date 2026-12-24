import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { cloneElement, type ReactElement } from 'react';
import type * as Recharts from 'recharts';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WeeklyKcalBarChart } from './WeeklyKcalBarChart';

// jsdom 量不到大小，圖表給固定寬高才畫得出長條
vi.mock('recharts', async (importOriginal) => ({
  ...(await importOriginal<typeof Recharts>()),
  ResponsiveContainer: ({
    children,
  }: {
    children: ReactElement<{ width: number; height: number }>;
  }) => cloneElement(children, { width: 400, height: 200 }),
}));

afterEach(cleanup);

const week = (weekStart: string, walk: number, run: number, ride: number) => ({
  weekStart,
  kcalByType: { walk, run, ride },
  totalKcal: walk + run + ride,
});
// 由左到右：沒有運動、兩種運動、一種運動（預設選最後一週）
const weeks = [
  week('2026-12-07', 0, 0, 0),
  week('2026-12-14', 0, 142, 337),
  week('2026-12-21', 0, 0, 900),
];

const outlines = () =>
  Array.from(document.querySelectorAll('path[stroke^="var(--chart-selected-outline"]')).map(
    (path) => path.getAttribute('d') ?? '',
  );
const bars = (type: string) =>
  document.querySelectorAll(`rect[fill="var(--color-activity-${type})"]`);

describe('WeeklyKcalBarChart', () => {
  it('AC-TRD-03 點長條選那一週，整根長條只有一圈外框、顏色不變', () => {
    render(<WeeklyKcalBarChart weeks={weeks} />);

    fireEvent.click(bars('run')[0]!);

    expect(screen.getByRole('status')).toHaveTextContent('12/14');
    expect(screen.getByRole('status')).toHaveTextContent('479 kcal');
    // 兩段各畫左右兩條邊；上邊、底邊整根各只有一條
    const lines = outlines();
    expect(lines).toHaveLength(2);
    expect(lines.join('').match(/h/g)).toHaveLength(2);
    // 兩週的自行車長條維持原本顏色
    expect(bars('ride')).toHaveLength(2);
  });

  it('AC-TRD-03 點沒有運動的週也能選，只標日期、沒有外框', () => {
    render(<WeeklyKcalBarChart weeks={weeks} />);
    expect(outlines()).toHaveLength(1);

    fireEvent.click(document.querySelector('.recharts-reference-area-rect')!);

    expect(screen.getByRole('status')).toHaveTextContent('12/07');
    expect(outlines()).toHaveLength(0);
  });
});
