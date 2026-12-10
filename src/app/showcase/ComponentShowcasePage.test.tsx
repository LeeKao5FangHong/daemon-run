import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { expect, it } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { Providers } from '../providers';
import { router } from '../router';

it('從選單切換到元件展示頁，看得到各區塊', async () => {
  const memoryRouter = createMemoryRouter(router.routes);
  render(
    <Providers>
      <RouterProvider router={memoryRouter} />
    </Providers>,
  );

  await userEvent.click(screen.getByRole('button', { name: zhTW.nav.openMenu }));
  const drawer = screen.getByRole('dialog', { name: zhTW.nav.menu });
  await userEvent.click(within(drawer).getByRole('link', { name: zhTW.nav.components }));

  for (const title of Object.values(zhTW.showcase.sections)) {
    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
  }
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
