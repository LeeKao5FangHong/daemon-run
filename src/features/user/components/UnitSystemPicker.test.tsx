import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { UnitSystemPicker } from './UnitSystemPicker';

it('FR-PROF-04 點選英制時回報 imperial', async () => {
  const handleChange = vi.fn();
  render(<UnitSystemPicker value="metric" onChange={handleChange} />);

  expect(screen.getByRole('radio', { name: '公制' })).toBeChecked();
  await userEvent.click(screen.getByRole('radio', { name: '英制' }));

  expect(handleChange).toHaveBeenCalledWith('imperial');
});
