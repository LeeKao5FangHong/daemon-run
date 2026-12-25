import { describe, expect, it } from 'vitest';

import { accountSecurityContent, formatDate, formatDateTime } from './accountSecurityContent.ts';
import { renderAccountSecurityEmail } from './renderEmail.ts';

// 2026-12-20（日）07:30 UTC = 台北 15:30
const AT = Date.parse('2026-12-20T07:30:00Z');
const TZ = 'Asia/Taipei';

describe('accountSecurityContent', () => {
  it('時間依使用者時區顯示，格式照設計稿（NFR-COM-10）', () => {
    expect(formatDateTime(AT, TZ)).toBe('2026/12/20（日）15:30');
    expect(formatDateTime(AT, 'America/New_York')).toBe('2026/12/20（日）02:30');
    expect(formatDate(Date.parse('2027-01-04T16:30:00Z'), TZ)).toBe('2027/1/5');
  });

  it('新裝置登入：照 27-04c2，含登入資訊與重設密碼按鈕', () => {
    const content = accountSecurityContent('new_device', {
      at: AT,
      timeZone: TZ,
      nickname: '小明',
      deviceLabel: 'Windows・Chrome',
    });
    expect(content.heading).toBe('你的帳號在新裝置登入');
    expect(content.intro).toEqual(['嗨，小明：', '你的 daemon run 帳號剛剛在一台新裝置上登入。']);
    expect(content.box).toEqual({
      title: '登入資訊',
      lines: ['時間：2026/12/20（日）15:30', '裝置：Windows・Chrome'],
    });
    expect(content.reassurance).toBe('如果是你本人登入，不需要做任何事。');
    expect(content.warning).toEqual({
      title: '不是你本人？',
      text: '請立即重設密碼，保護你的帳號安全。',
    });
    expect(content.action).toEqual({
      label: '重設密碼',
      path: '/forgot-password',
      placement: 'afterWarning',
    });
    expect(content.inApp).toMatchObject({ title: '新裝置登入', link: '/profile' });
  });

  it('密碼變更：照 27-04c1，含變更的時間與裝置', () => {
    const content = accountSecurityContent('password_changed', {
      at: AT,
      timeZone: TZ,
      nickname: '小明',
      deviceLabel: 'iPhone・Safari',
    });
    expect(content.heading).toBe('你的密碼已變更');
    expect(content.intro[1]).toBe('你的 daemon run 帳號密碼剛剛變更了。');
    expect(content.box).toEqual({
      title: '變更資訊',
      lines: ['時間：2026/12/20（日）15:30', '裝置：iPhone・Safari'],
    });
    expect(content.reassurance).toBe('如果是你本人操作，不需要做任何事。');
    expect(content.inApp.title).toBe('密碼已變更');
  });

  it('帳號待刪除：照 27-04c3，按鈕在「改變心意了嗎？」下方', () => {
    const content = accountSecurityContent('deletion_requested', {
      at: AT,
      timeZone: TZ,
      nickname: '小明',
      deletionScheduledAt: AT + 30 * 24 * 60 * 60 * 1000,
    });
    expect(content.heading).toBe('你的帳號將於 2027/1/19 刪除');
    expect(content.intro).toEqual([
      '嗨，小明：',
      '我們已收到你刪除帳號的申請。',
      '30 天後帳號會永久刪除，所有紀錄、軌跡與徽章都無法復原。',
    ]);
    expect(content.box).toEqual({
      title: '改變心意了嗎？',
      lines: ['在 2027/1/19 前登入並按「取消刪除」，帳號就會恢復，所有紀錄照常保留。'],
    });
    expect(content.warning).toEqual({
      title: '不是你本人申請？',
      text: '請立即登入取消刪除，並重設密碼。',
    });
    expect(content.action).toEqual({
      label: '登入並取消刪除',
      path: '/login',
      placement: 'afterBox',
    });
    expect(content.inApp.title).toBe('帳號將於 2027/1/19 刪除');
  });

  it('建立個人存取金鑰：寫明名稱、期限與裝置，提醒不是本人就撤銷', () => {
    const content = accountSecurityContent('access_key_created', {
      at: AT,
      timeZone: TZ,
      nickname: '小明',
      deviceLabel: 'macOS・Chrome',
      keyName: '筆電 MCP',
      keyExpiresAt: AT + 30 * 24 * 60 * 60 * 1000,
    });
    expect(content.box.lines).toEqual([
      '名稱：筆電 MCP',
      '有效期限：2027/1/19',
      '時間：2026/12/20（日）15:30',
      '裝置：macOS・Chrome',
    ]);
    expect(content.warning.text).toContain('撤銷');
    expect(content.action).toEqual({
      label: '登入並撤銷金鑰',
      path: '/login',
      placement: 'afterWarning',
    });
    expect(content.inApp.link).toBe('/profile');
    // 通知裡不會有金鑰本身，只有名稱
    expect(JSON.stringify(content)).not.toContain('drk_');
  });

  it('撤銷個人存取金鑰：只有名稱、時間與裝置，提醒不是本人就重設密碼', () => {
    const content = accountSecurityContent('access_key_revoked', {
      at: AT,
      timeZone: TZ,
      nickname: '小明',
      deviceLabel: 'macOS・Chrome',
      keyName: '筆電 MCP',
    });
    expect(content.box.lines).toEqual([
      '名稱：筆電 MCP',
      '時間：2026/12/20（日）15:30',
      '裝置：macOS・Chrome',
    ]);
    expect(content.warning.text).toContain('重設密碼');
    expect(content.action.path).toBe('/forgot-password');
    expect(content.inApp.body).toContain('筆電 MCP');
    expect(content.inApp.link).toBe('/profile');
    expect(JSON.stringify(content)).not.toContain('drk_');
  });

  it('金鑰即將到期：寫明名稱與到期日，提醒重新建立', () => {
    const content = accountSecurityContent('access_key_expiring', {
      at: AT,
      timeZone: TZ,
      keyName: '筆電 MCP',
      keyExpiresAt: AT + 3 * 24 * 60 * 60 * 1000,
    });
    expect(content.inApp.title).toBe('個人存取金鑰即將到期');
    expect(content.inApp.body).toContain('筆電 MCP');
    expect(content.inApp.body).toContain('2026/12/23');
    expect(content.inApp.body).toContain('重新建立');
    expect(content.inApp.link).toBe('/profile');
  });

  it('不過期的金鑰期限寫「不過期」', () => {
    const content = accountSecurityContent('access_key_created', {
      at: AT,
      timeZone: TZ,
      keyName: 'x',
      keyExpiresAt: null,
    });
    expect(content.box.lines).toContain('有效期限：不過期');
  });

  it('沒有暱稱時問候只寫「嗨：」', () => {
    expect(accountSecurityContent('password_changed', { at: AT, timeZone: TZ }).intro[0]).toBe(
      '嗨：',
    );
  });
});

describe('renderAccountSecurityEmail', () => {
  const content = accountSecurityContent('new_device', {
    at: AT,
    timeZone: TZ,
    nickname: '小明',
    deviceLabel: 'iPhone・Safari',
  });

  it('產生繁體中文的 HTML 與純文字版，頁尾說明無法取消訂閱（FR-NOTI-06、NFR-COM-11）', async () => {
    const { html, text } = await renderAccountSecurityEmail({
      content,
      appUrl: 'https://app.example.com',
    });
    expect(html).toContain('lang="zh-Hant"');
    expect(html).toContain('你的帳號在新裝置登入');
    expect(html).toContain('iPhone・Safari');
    expect(html).toContain('href="https://app.example.com/forgot-password"');
    expect(text).toContain('這是帳號安全通知，為了保護你的帳號，無法取消訂閱。');
    expect(html).not.toMatch(/href="[^"]*unsubscribe/i);
    expect(text).toContain('2026/12/20（日）15:30');
    expect(text).not.toContain('<');
  });

  it('按鈕位置：新裝置在「不是你本人？」之後，待刪除在資訊框之後', async () => {
    const newDevice = (await renderAccountSecurityEmail({ content, appUrl: 'https://a.example' }))
      .text;
    expect(newDevice.indexOf('重設密碼 https://')).toBeGreaterThan(
      newDevice.indexOf('不是你本人？'),
    );

    const deletion = accountSecurityContent('deletion_requested', {
      at: AT,
      timeZone: TZ,
      deletionScheduledAt: AT,
    });
    const text = (
      await renderAccountSecurityEmail({ content: deletion, appUrl: 'https://a.example' })
    ).text;
    expect(text.indexOf('登入並取消刪除 https://')).toBeLessThan(text.indexOf('不是你本人申請？'));
    expect(text.indexOf('登入並取消刪除 https://')).toBeGreaterThan(text.indexOf('改變心意了嗎？'));
  });

  it('沒有前端網址時不放按鈕', async () => {
    const { html } = await renderAccountSecurityEmail({ content });
    expect(html).not.toContain('/forgot-password"');
  });
});
