import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { BottomSheet } from './BottomSheet';
import { PopupDialog } from './PopupDialog';

it('疊在其他視窗上時按 Esc 只關自己，外層視窗不關', () => {
  const closeOuter = vi.fn();
  const closeSheet = vi.fn();
  render(
    <PopupDialog title="商店" closeLabel="關閉" onClose={closeOuter}>
      <BottomSheet isPage title="四花瓣" onCancel={closeSheet}>
        <p>取得方式</p>
      </BottomSheet>
    </PopupDialog>,
  );

  screen
    .getByRole('dialog', { name: '四花瓣' })
    .dispatchEvent(new Event('cancel', { cancelable: true }));

  expect(closeSheet).toHaveBeenCalledOnce();
  expect(closeOuter).not.toHaveBeenCalled();
});
