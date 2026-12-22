import { describe, expect, it, vi } from 'vitest';

import { EMAIL_FROM, createEmailSender, logOnlySender, resendSender } from './sender.ts';

const email = {
  to: 'someone@example.com',
  subject: '主旨',
  html: '<p>內文</p>',
  text: '內文',
  tag: 'account_security.password_changed',
};

describe('resendSender', () => {
  it('以 API key 呼叫 Resend，寄件人是 noreply@daemon-run.app', async () => {
    const fetchImpl = vi.fn(async () => new Response('{"id":"1"}', { status: 200 }));
    await resendSender('re_test', fetchImpl as unknown as typeof fetch).send(email);

    expect(fetchImpl).toHaveBeenCalledOnce();
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer re_test' });
    expect(JSON.parse(init.body as string)).toEqual({
      from: EMAIL_FROM,
      to: ['someone@example.com'],
      subject: '主旨',
      html: '<p>內文</p>',
      text: '內文',
    });
    expect(EMAIL_FROM).toBe('daemon run <noreply@daemon-run.app>');
  });

  it('Resend 回傳錯誤時丟錯，錯誤訊息只有狀態碼', async () => {
    const fetchImpl = vi.fn(async () => new Response('to: someone@example.com', { status: 422 }));
    const sending = resendSender('re_test', fetchImpl as unknown as typeof fetch).send(email);
    await expect(sending).rejects.toThrow('Resend responded 422');
    await expect(sending).rejects.not.toThrow(/someone/);
  });
});

describe('createEmailSender', () => {
  it('沒有 RESEND_API_KEY 時只記錄、不呼叫 fetch', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const sender = createEmailSender({ get: () => undefined });

    expect(sender).toBe(logOnlySender);
    await sender.send(email);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(warn.mock.calls[0]?.[0]).toContain('account_security.password_changed');
    expect(warn.mock.calls[0]?.[0]).not.toContain('someone@example.com');
    fetchSpy.mockRestore();
    warn.mockRestore();
  });
});
