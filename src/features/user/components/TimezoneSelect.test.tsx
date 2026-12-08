import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { getBrowserTimeZone } from '@/lib/timezone';

import { TimezoneSelect } from './TimezoneSelect';

// SelectField 的按鈕名稱為「標籤 + 目前選項」，例如「時區 Asia/Taipei」
const getTrigger = () => screen.getByRole('button', { name: /^時區/ });

it('FR-PROF-03 沒有時區時預選瀏覽器時區', () => {
  render(<TimezoneSelect value={undefined} onChangeTimezone={vi.fn()} />);

  expect(getTrigger()).toHaveTextContent(getBrowserTimeZone());
});

it('FR-PROF-03 可改選其他時區', async () => {
  const user = userEvent.setup();
  const handleChange = vi.fn();
  render(<TimezoneSelect value="Asia/Taipei" onChangeTimezone={handleChange} />);

  await user.click(getTrigger());
  await user.click(screen.getByRole('button', { name: 'America/New_York' }));

  expect(handleChange).toHaveBeenCalledWith('America/New_York');
});

it('NFR-COM-06 錯誤訊息與欄位關聯', () => {
  render(<TimezoneSelect value="Asia/Taipei" onChangeTimezone={vi.fn()} error="請選擇時區" />);

  expect(getTrigger()).toHaveAccessibleDescription('請選擇時區');
});
