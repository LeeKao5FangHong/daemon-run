import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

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

  const select = screen.getByRole('button', { name: /^運動類型/ });
  expect(select).toHaveAccessibleDescription('請選擇運動類型');
});

const ACTIVITY_OPTIONS = [
  { value: 'walk', label: '健走' },
  { value: 'run', label: '跑步' },
  { value: 'ride', label: '自行車' },
];

it('下拉選單點開後顯示其餘選項，選取後收合並通知選中的值', async () => {
  const handleChange = vi.fn();
  render(
    <SelectField
      label="運動類型"
      options={ACTIVITY_OPTIONS}
      defaultValue="walk"
      onChange={handleChange}
    />,
  );
  const select = screen.getByRole('button', { name: /^運動類型/ });
  expect(select).toHaveTextContent('健走');
  expect(screen.queryByRole('list')).not.toBeInTheDocument();

  await userEvent.click(select);

  const options = within(screen.getByRole('list'))
    .getAllByRole('button')
    .map((option) => option.textContent);
  expect(options).toEqual(['跑步', '自行車']);
  await userEvent.click(screen.getByRole('button', { name: '跑步' }));
  expect(handleChange).toHaveBeenCalledWith('run');
  expect(screen.queryByRole('list')).not.toBeInTheDocument();
  expect(select).toHaveTextContent('跑步');
});

it('下拉選單沒有選值時顯示提示文字，按 Esc 收合', async () => {
  render(<SelectField label="運動類型" placeholder="請選擇" options={ACTIVITY_OPTIONS} />);
  const select = screen.getByRole('button', { name: /^運動類型/ });
  expect(select).toHaveTextContent('請選擇');

  await userEvent.click(select);
  expect(within(screen.getByRole('list')).getAllByRole('button')).toHaveLength(3);
  await userEvent.keyboard('{Escape}');

  expect(screen.queryByRole('list')).not.toBeInTheDocument();
  expect(select).toHaveFocus();
});

it('停用的下拉選單不能展開', async () => {
  render(<SelectField label="運動類型" options={ACTIVITY_OPTIONS} defaultValue="walk" disabled />);

  await userEvent.click(screen.getByRole('button', { name: /^運動類型/ }));

  expect(screen.queryByRole('list')).not.toBeInTheDocument();
});

it('NFR-COM-06 浮動標籤仍是欄位的標籤，錯誤訊息仍與欄位關聯', () => {
  render(<TextField floatingLabel label="信箱" error="信箱格式不正確" />);

  const input = screen.getByLabelText('信箱');
  // :placeholder-shown 判斷有沒有值用的空白 placeholder
  expect(input).toHaveAttribute('placeholder', ' ');
  expect(input).toHaveAccessibleDescription('信箱格式不正確');
});

it('浮動標籤的下拉選單以標籤命名，選了以後顯示選取的值', async () => {
  const user = userEvent.setup();
  const handleChange = vi.fn();
  render(
    <SelectField
      floatingLabel
      label="性別"
      options={[
        { value: 'male', label: '男' },
        { value: 'female', label: '女' },
      ]}
      onChange={handleChange}
    />,
  );

  await user.click(screen.getByRole('button', { name: '性別' }));
  await user.click(screen.getByRole('button', { name: '女' }));

  expect(handleChange).toHaveBeenCalledWith('female');
  expect(screen.getByRole('button', { name: '性別 女' })).toBeInTheDocument();
});

it('輸入框左側可以放裝飾圖示，標籤仍是欄位名稱', () => {
  render(<TextField floatingLabel label="信箱" startIcon={<svg data-testid="mail" />} />);

  expect(screen.getByLabelText('信箱')).toHaveClass('pl-11');
  expect(screen.getByTestId('mail')).toBeInTheDocument();
});
