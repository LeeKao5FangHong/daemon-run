// 把 React Email 範本轉成信件的 HTML 與純文字版（#40）
import { render, toPlainText } from '@react-email/components';
import { createElement } from 'react';

import { AccountSecurityEmail, type AccountSecurityEmailProps } from './AccountSecurityEmail.tsx';

export async function renderAccountSecurityEmail(props: AccountSecurityEmailProps) {
  const html = await render(createElement(AccountSecurityEmail, props));
  return { html, text: toPlainText(html) };
}
