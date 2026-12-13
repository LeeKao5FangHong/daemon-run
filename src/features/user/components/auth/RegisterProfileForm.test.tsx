import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { getBrowserTimeZone } from '@/lib/timezone';

import { RegisterProfileForm } from './RegisterProfileForm';

const submitButton = () => screen.getByRole('button', { name: '完成設定' });

it('AC-AUTH-04 未選性別、未填身高或體重時「完成設定」不可按', async () => {
  const user = userEvent.setup();
  render(<RegisterProfileForm onSubmit={vi.fn()} />);
  expect(submitButton()).toBeDisabled();

  await user.type(screen.getByLabelText('身高（cm）'), '170');
  await user.type(screen.getByLabelText('體重（kg）'), '60');
  expect(submitButton()).toBeDisabled();

  await user.click(screen.getByRole('button', { name: /^性別/ }));
  await user.click(screen.getByRole('button', { name: '女' }));
  expect(submitButton()).toBeEnabled();

  await user.clear(screen.getByLabelText('體重（kg）'));
  expect(submitButton()).toBeDisabled();
});

it('AC-AUTH-04 身高 300、體重 500 時提示範圍且「完成設定」不可按', async () => {
  const user = userEvent.setup();
  render(<RegisterProfileForm onSubmit={vi.fn()} />);

  await user.click(screen.getByRole('button', { name: /^性別/ }));
  await user.click(screen.getByRole('button', { name: '男' }));
  await user.type(screen.getByLabelText('身高（cm）'), '300');
  await user.type(screen.getByLabelText('體重（kg）'), '500');
  await user.tab();

  expect(screen.getByLabelText('身高（cm）')).toHaveAccessibleDescription('請輸入 100–250 cm');
  expect(screen.getByLabelText('體重（kg）')).toHaveAccessibleDescription('請輸入 20–200 kg');
  expect(submitButton()).toBeDisabled();
});

it('FR-AUTH-02 送出值包含瀏覽器時區', async () => {
  const user = userEvent.setup();
  const handleSubmit = vi.fn();
  render(<RegisterProfileForm onSubmit={handleSubmit} />);

  await user.click(screen.getByRole('button', { name: /^性別/ }));
  await user.click(screen.getByRole('button', { name: '不透露' }));
  await user.type(screen.getByLabelText('身高（cm）'), '165');
  await user.type(screen.getByLabelText('體重（kg）'), '55.5');
  await user.click(submitButton());

  expect(handleSubmit).toHaveBeenCalledWith({
    gender: 'undisclosed',
    heightCm: 165,
    weightKg: 55.5,
    timezone: getBrowserTimeZone(),
  });
});
