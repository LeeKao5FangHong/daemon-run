import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { MascotMotionShowcase } from './MascotMotionShowcase';

it('不穿與兩種襪子各配三種運動，共 9 個角色', () => {
  render(<MascotMotionShowcase />);
  expect(screen.getAllByTestId('mascot-motion-card')).toHaveLength(9);
  expect(
    screen.getByText(
      `${zhTW.showcase.mascotMotion.sock['christmas-socks']}・${zhTW.showcase.mascotMotion.activity.ride}`,
    ),
  ).toBeInTheDocument();
});

it('可以切換運動中、休息、暫停喘氣', async () => {
  render(<MascotMotionShowcase />);
  const text = zhTW.showcase.mascotMotion.states;
  expect(screen.getByRole('button', { name: text.move })).toHaveAttribute('aria-pressed', 'true');
  await userEvent.click(screen.getByRole('button', { name: text.pant }));
  expect(screen.getByRole('button', { name: text.pant })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: text.move })).toHaveAttribute('aria-pressed', 'false');
});
