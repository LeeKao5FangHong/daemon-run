import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { Button } from './Button';
import { IconButton } from './IconButton';

it('NFR-COM-06 按鈕可用鍵盤聚焦並按下', async () => {
  const handleClick = vi.fn();
  render(<Button onClick={handleClick}>儲存</Button>);

  await userEvent.tab();
  await userEvent.keyboard('{Enter}');

  expect(screen.getByRole('button', { name: '儲存' })).toHaveFocus();
  expect(handleClick).toHaveBeenCalledOnce();
});

it('停用的按鈕按了沒有反應', async () => {
  const handleClick = vi.fn();
  render(
    <Button disabled onClick={handleClick}>
      儲存
    </Button>,
  );

  await userEvent.click(screen.getByRole('button', { name: '儲存' }));

  expect(handleClick).not.toHaveBeenCalled();
});

it('按鈕預設不會送出表單', () => {
  render(<Button>取消</Button>);

  expect(screen.getByRole('button', { name: '取消' })).toHaveAttribute('type', 'button');
});

it('NFR-COM-06 圖示按鈕有可讀的名稱', () => {
  render(
    <IconButton aria-label="通知">
      <svg aria-hidden="true" />
    </IconButton>,
  );

  expect(screen.getByRole('button', { name: '通知' })).toBeInTheDocument();
});
