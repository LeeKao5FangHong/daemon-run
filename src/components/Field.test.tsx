import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { SelectField } from './SelectField';
import { TextField } from './TextField';

it('NFR-COM-06 輸入框的錯誤訊息與欄位關聯', () => {
  render(<TextField label="電子郵件" error="信箱格式不正確" />);

  const input = screen.getByLabelText('電子郵件');
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(input).toHaveAccessibleDescription('信箱格式不正確');
});

it('輸入框通過驗證時顯示勾號', () => {
  render(<TextField label="暱稱" validLabel="格式正確" />);

  expect(screen.getByText('格式正確')).toBeInTheDocument();
});

it('NFR-COM-06 下拉選單的標籤與錯誤訊息與欄位關聯', () => {
  render(
    <SelectField
      label="運動類型"
      placeholder="請選擇"
      options={[{ value: 'walk', label: '健走' }]}
      defaultValue=""
      error="請選擇運動類型"
    />,
  );

  const select = screen.getByRole('combobox', { name: '運動類型' });
  expect(select).toHaveAccessibleDescription('請選擇運動類型');
});
