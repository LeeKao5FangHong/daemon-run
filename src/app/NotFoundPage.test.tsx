import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, it } from 'vitest';

import { DEFAULT_MASCOT_COLOR, MascotLookContext } from '@/components/mascotLook';

import { NotFoundPage } from './NotFoundPage';

it('404 頁的角色固定是預設外觀，不跟使用者的造型', () => {
  render(
    <MascotLookContext value={{ colorHex: '#FF9DB0' }}>
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>
    </MascotLookContext>,
  );

  expect(screen.getByTestId('mascot')).toHaveAttribute('data-color', DEFAULT_MASCOT_COLOR);
});
