import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it } from 'vitest';

import { SoundSettings } from './SoundSettings';

afterEach(() => {
  localStorage.clear();
});

const music = () => screen.getByRole('switch', { name: '背景音樂' });
const sfx = () => screen.getByRole('switch', { name: '音效' });

it('AC-SND-01 第一次使用的裝置：「背景音樂」為關閉，「音效」為開啟', () => {
  render(<SoundSettings />);

  expect(music()).not.toBeChecked();
  expect(sfx()).toBeChecked();
});

it('AC-SND-02 開啟「背景音樂」後重新載入仍為開啟，「音效」不受影響', async () => {
  const first = render(<SoundSettings />);
  await userEvent.click(music());
  expect(music()).toBeChecked();

  first.unmount();
  render(<SoundSettings />);
  expect(music()).toBeChecked();
  expect(sfx()).toBeChecked();
});
