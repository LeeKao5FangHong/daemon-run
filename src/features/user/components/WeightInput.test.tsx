import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';

import type { UnitSystem } from '@/types/enums';

import { WeightInput } from './WeightInput';

type HarnessProps = {
  initialKg?: number;
  unitSystem: UnitSystem;
  onChangeKg?: (weightKg: number | undefined) => void;
};

// 模擬表單：把回傳的 kg 存起來再傳回元件
function Harness({ initialKg, unitSystem, onChangeKg }: HarnessProps) {
  const [valueKg, setValueKg] = useState(initialKg);
  return (
    <WeightInput
      unitSystem={unitSystem}
      valueKg={valueKg}
      onChangeKg={(weightKg) => {
        setValueKg(weightKg);
        onChangeKg?.(weightKg);
      }}
    />
  );
}

it('英制輸入 150 lb 時回傳 68.0 kg', async () => {
  const handleChange = vi.fn();
  render(<Harness unitSystem="imperial" onChangeKg={handleChange} />);

  await userEvent.type(screen.getByLabelText('體重（lb）'), '150');

  expect(handleChange).toHaveBeenLastCalledWith(68);
  expect(screen.getByLabelText('體重（lb）')).toHaveValue(150);
});

it('公制直接回傳輸入的 kg', async () => {
  const handleChange = vi.fn();
  render(<Harness unitSystem="metric" onChangeKg={handleChange} />);

  await userEvent.type(screen.getByLabelText('體重（kg）'), '60.5');

  expect(handleChange).toHaveBeenLastCalledWith(60.5);
});

it('英制顯示既有體重換算後的 lb', () => {
  render(<Harness unitSystem="imperial" initialKg={60} />);

  expect(screen.getByLabelText('體重（lb）')).toHaveValue(132.3);
});

it('切換單位時重新換算顯示的數字', () => {
  const { rerender } = render(<Harness unitSystem="metric" initialKg={60} />);
  expect(screen.getByLabelText('體重（kg）')).toHaveValue(60);

  rerender(<Harness unitSystem="imperial" initialKg={60} />);

  expect(screen.getByLabelText('體重（lb）')).toHaveValue(132.3);
});

it('清空時回傳 undefined', async () => {
  const handleChange = vi.fn();
  render(<Harness unitSystem="metric" initialKg={60} onChangeKg={handleChange} />);

  await userEvent.clear(screen.getByLabelText('體重（kg）'));

  expect(handleChange).toHaveBeenLastCalledWith(undefined);
});
