import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { Checkbox } from './Checkbox';
import { Switch } from './Switch';

it('NFR-COM-06 開關可用鍵盤切換並回報目前狀態', async () => {
  const handleChange = vi.fn();
  render(<Switch label="每日提醒" isChecked={false} onChange={handleChange} />);

  await userEvent.tab();
  await userEvent.keyboard(' ');

  expect(screen.getByRole('switch', { name: '每日提醒' })).toHaveAttribute('aria-checked', 'false');
  expect(handleChange).toHaveBeenCalledWith(true);
});

it('NFR-COM-06 點標籤文字可勾選核取方塊', async () => {
  render(<Checkbox label="同意條款" />);

  await userEvent.click(screen.getByText('同意條款'));

  expect(screen.getByRole('checkbox', { name: '同意條款' })).toBeChecked();
});
