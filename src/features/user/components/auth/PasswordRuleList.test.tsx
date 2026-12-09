import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { PasswordRuleList } from './PasswordRuleList';

const items = () => screen.getAllByRole('listitem').map((item) => item.textContent);

it('還沒輸入時顯示「密碼規則」，三項都不標示結果', () => {
  render(<PasswordRuleList password="" confirmPassword="" />);

  expect(screen.getByText('密碼規則')).toBeInTheDocument();
  expect(items()).toEqual(['至少 8 個字元', '包含英文與數字', '兩次輸入一致']);
});

it('AC-AUTH-02 密碼 7 碼且兩次不同時，標題改為「密碼尚未符合規則」並逐項標示', () => {
  render(<PasswordRuleList password="abc1234" confirmPassword="abc123" />);

  expect(screen.getByText('密碼尚未符合規則')).toBeInTheDocument();
  expect(items()).toEqual(['至少 8 個字元未符合', '包含英文與數字已符合', '兩次輸入一致未符合']);
});

it.each([
  ['只有英文', 'abcdefgh'],
  ['只有數字', '12345678'],
])('AC-AUTH-02 %s時「包含英文與數字」未符合', (_case, password) => {
  render(<PasswordRuleList password={password} confirmPassword={password} />);

  expect(items()).toContain('包含英文與數字未符合');
});

it('全部符合時三項都標示已符合', () => {
  render(<PasswordRuleList password="abcd1234" confirmPassword="abcd1234" />);

  expect(screen.getByText('密碼規則')).toBeInTheDocument();
  expect(items()).toEqual(['至少 8 個字元已符合', '包含英文與數字已符合', '兩次輸入一致已符合']);
});
