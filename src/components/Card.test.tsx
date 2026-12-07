import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { Card } from './Card';

it('有 onClick 的卡片是按鈕', async () => {
  const handleClick = vi.fn();
  render(<Card onClick={handleClick}>晨跑</Card>);

  await userEvent.click(screen.getByRole('button', { name: '晨跑' }));

  expect(handleClick).toHaveBeenCalledOnce();
});

it('NFR-COM-06 卡片錯誤訊息與卡片關聯', () => {
  render(
    <Card onClick={() => {}} error="同步失敗，點一下重試">
      晨跑
    </Card>,
  );

  expect(screen.getByRole('button')).toHaveAccessibleDescription('同步失敗，點一下重試');
});
