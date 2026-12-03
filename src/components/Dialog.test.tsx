import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { Button } from './Button';
import { Dialog } from './Dialog';

it('NFR-COM-06 對話框開啟時焦點在第一顆按鈕，且有標題與說明', () => {
  render(
    <Dialog isOpen title="刪除紀錄？" description="刪除後將無法復原" onClose={() => {}}>
      <Button size="dialog">取消</Button>
      <Button size="dialog" variant="danger">
        刪除
      </Button>
    </Dialog>,
  );

  expect(screen.getByRole('dialog', { name: '刪除紀錄？' })).toHaveAccessibleDescription(
    '刪除後將無法復原',
  );
  expect(screen.getByRole('button', { name: '取消' })).toHaveFocus();
});

it('按 Esc 時通知關閉', () => {
  const handleClose = vi.fn();
  render(
    <Dialog isOpen title="確認儲存修改？" onClose={handleClose}>
      <Button size="dialog">取消</Button>
    </Dialog>,
  );

  screen.getByRole('dialog').dispatchEvent(new Event('cancel', { cancelable: true }));

  expect(handleClose).toHaveBeenCalledOnce();
});

it('沒有開啟時不顯示', () => {
  render(
    <Dialog isOpen={false} title="確認儲存修改？" onClose={() => {}}>
      <Button size="dialog">取消</Button>
    </Dialog>,
  );

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
