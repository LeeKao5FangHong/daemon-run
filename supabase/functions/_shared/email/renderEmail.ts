// 把 React Email 範本轉成信件的 HTML 與純文字版（#40）
import { render, toPlainText } from '@react-email/components';
import { createElement } from 'react';

import { AccountSecurityEmail, type AccountSecurityEmailProps } from './AccountSecurityEmail.tsx';
import {
  WeeklySummaryEmail,
  weeklySummarySubject,
  type WeeklySummaryEmailProps,
} from './WeeklySummaryEmail.tsx';

export async function renderAccountSecurityEmail(props: AccountSecurityEmailProps) {
  const html = await render(createElement(AccountSecurityEmail, props));
  return { html, text: toPlainText(html) };
}

export async function renderWeeklySummaryEmail(props: WeeklySummaryEmailProps) {
  const html = await render(createElement(WeeklySummaryEmail, props));
  return { subject: weeklySummarySubject(props), html, text: toPlainText(html) };
}
