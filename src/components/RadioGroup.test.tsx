import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { ActivityTypeSelect } from './ActivityTypeSelect';
import { UnitToggle } from './UnitToggle';

it('FR-PROF-04 點選英制時回報 imperial', async () => {
  const handleChange = vi.fn();
  render(<UnitToggle value="metric" onChange={handleChange} />);

  expect(screen.getByRole('radio', { name: '公制' })).toBeChecked();
  await userEvent.click(screen.getByRole('radio', { name: '英制' }));

  expect(handleChange).toHaveBeenCalledWith('imperial');
});

it('FR-PROF-05 點選跑步時回報 run', async () => {
  const handleChange = vi.fn();
  render(<ActivityTypeSelect label="預設活動類型" value="walk" onChange={handleChange} />);

  expect(screen.getByRole('group', { name: '預設活動類型' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('radio', { name: '跑步' }));

  expect(handleChange).toHaveBeenCalledWith('run');
});

it('NFR-COM-06 可用鍵盤的方向鍵切換選項', async () => {
  const handleChange = vi.fn();
  render(<ActivityTypeSelect label="預設活動類型" value="walk" onChange={handleChange} />);

  await userEvent.tab();
  expect(screen.getByRole('radio', { name: '健走' })).toHaveFocus();
  await userEvent.keyboard('{ArrowRight}');

  expect(handleChange).toHaveBeenCalledWith('run');
});

it('NFR-COM-06 錯誤訊息與群組關聯', () => {
  render(
    <ActivityTypeSelect label="預設活動類型" value="walk" onChange={vi.fn()} error="請選擇類型" />,
  );

  expect(screen.getByRole('group', { name: '預設活動類型' })).toHaveAccessibleDescription(
    '請選擇類型',
  );
});
