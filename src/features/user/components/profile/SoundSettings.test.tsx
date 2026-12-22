import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { SoundSettings } from './SoundSettings';

afterEach(() => {
  localStorage.clear();
});

const master = () => screen.getByRole('slider', { name: '主音量' });
const music = () => screen.getByRole('slider', { name: '背景音樂' });
const sfx = () => screen.getByRole('slider', { name: '音效' });

it('AC-SND-01 第一次使用的裝置：主音量、背景音樂與音效都是 50（範圍 0–100）', () => {
  render(<SoundSettings />);

  [master(), music(), sfx()].forEach((slider) => {
    expect(slider).toHaveValue('50');
    expect(slider).toHaveAttribute('min', '0');
    expect(slider).toHaveAttribute('max', '100');
  });
});

it('AC-SND-02 拉動「背景音樂」後重新載入仍是那個音量，其他兩條不受影響', () => {
  const first = render(<SoundSettings />);
  fireEvent.change(music(), { target: { value: '35' } });
  expect(music()).toHaveValue('35');
  expect(screen.getByText('35')).toBeInTheDocument();
  first.unmount();

  render(<SoundSettings />);
  expect(music()).toHaveValue('35');
  expect(master()).toHaveValue('50');
  expect(sfx()).toHaveValue('50');
});

it('拉動「主音量」「音效」各自記住，拉到 0 就是關閉', () => {
  render(<SoundSettings />);

  fireEvent.change(master(), { target: { value: '60' } });
  fireEvent.change(sfx(), { target: { value: '0' } });

  expect(master()).toHaveValue('60');
  expect(sfx()).toHaveValue('0');
  expect(music()).toHaveValue('50');
});
